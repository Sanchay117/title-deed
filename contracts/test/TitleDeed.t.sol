// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {TitleDeed} from "../src/TitleDeed.sol";

/// Stand-in for both PQC precompiles on Foundry's local EVM, which has none.
/// The real ones run on the testnet (see scripts/td.ts). A signature counts as
/// valid here when it equals keccak256("ok", pubkey, message).
contract MockPqc {
    mapping(address => bytes) public keyOf;
    mapping(address => bool) public provenOf;

    function setKey(address account, bytes calldata key, bool proven) external {
        keyOf[account] = key;
        provenOf[account] = proven;
    }

    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external pure returns (bool)
    {
        return keccak256(signature) == keccak256(abi.encodePacked(keccak256(abi.encodePacked("ok", pubkey, message))));
    }

    function pqcKeyStatus(address account) external view returns (bool, uint8, bytes memory, bool) {
        bytes memory k = keyOf[account];
        return (k.length > 0, 1, k, provenOf[account]);
    }
}

/// Stand-in for the cross-VM bridge. It records every receipt and refuses
/// {"fail":{}} like qday-receipts does.
contract FakeBridge {
    uint256 public calls;
    uint8 public lastVm;
    string public lastTarget;
    bytes public lastPayload;

    function executeCrossVMCall(uint8 vm_, string calldata target, bytes calldata payload) external returns (bytes memory) {
        if (keccak256(payload) == keccak256('{"fail":{}}')) revert("refused by the Native contract");
        calls++;
        lastVm = vm_;
        lastTarget = target;
        lastPayload = payload;
        return bytes(string.concat('{"id":', Str.toString(calls), "}"));
    }
}

/// A seller whose account refuses incoming QOR.
contract RefusingSeller {
    receive() external payable {
        revert("no thanks");
    }
}

library Str {
    function toString(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        for (uint256 t = v; t != 0; t /= 10) ++len;
        bytes memory out = new bytes(len);
        for (; v != 0; v /= 10) out[--len] = bytes1(uint8(48 + (v % 10)));
        return string(out);
    }
}

contract TitleDeedTest is Test {
    address constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    address constant PQC_KEYS = 0x0000000000000000000000000000000000000a02;
    address constant BRIDGE = 0x0000000000000000000000000000000000000901;
    string constant RECEIPTS = "qor1xjayq5ev55tkzpml9klxwyshr7gdrha0nurha9jhm0f0gdckksgs3gltw8";
    string constant LABEL = "Khasra 112/4, Gomti Nagar, Lucknow (sample)";

    TitleDeed td;
    address registrar = makeAddr("registrar");
    address seller = makeAddr("seller");
    address buyerA = makeAddr("buyerA");
    address buyerB = makeAddr("buyerB");
    bytes32 constant DOC = keccak256("khasra record");
    bytes32 constant DEED = keccak256("sale deed");
    uint256 constant PRICE = 1.5 ether; // 1.5 QOR on the EVM lane (18 decimals)

    function setUp() public {
        vm.etch(PQC_VERIFY, address(new MockPqc()).code);
        vm.etch(PQC_KEYS, address(new MockPqc()).code);
        vm.etch(BRIDGE, address(new FakeBridge()).code);
        keys().setKey(registrar, hex"aa01", true);
        keys().setKey(seller, hex"bb02", true);
        keys().setKey(buyerA, hex"cc03", true);
        td = new TitleDeed(registrar, RECEIPTS, "qorechain-diana");
        vm.deal(buyerA, 10 ether);
        vm.deal(buyerB, 10 ether);
    }

    // ------------------------------------------------------------ helpers

    function keys() internal pure returns (MockPqc) {
        return MockPqc(PQC_KEYS);
    }

    function bridge() internal pure returns (FakeBridge) {
        return FakeBridge(BRIDGE);
    }

    function sig(bytes memory key, bytes memory message) internal pure returns (bytes memory) {
        return abi.encodePacked(keccak256(abi.encodePacked("ok", key, message)));
    }

    function registerPlot(address owner) internal returns (uint256 id) {
        uint256 next = td.plotCount() + 1;
        bytes memory m = td.signBytes(td.registerText(next, owner, DOC, LABEL));
        id = td.register(owner, DOC, LABEL, sig(hex"aa01", m));
    }

    function offer(uint256 id, uint256 sale, address buyer, uint256 price, uint256 deadline) internal view returns (bytes memory) {
        (address owner,,,) = td.plot(id);
        bytes memory key = keys().keyOf(owner);
        return sig(key, td.signBytes(td.offerText(id, sale, buyer, price, deadline, DEED)));
    }

    // ------------------------------------------------------- registration

    function test_registerNeedsTheRegistrarsPqSignature() public {
        uint256 id = registerPlot(seller);
        assertEq(id, 1);
        (address owner, uint64 sales, bytes32 doc, string memory label) = td.plot(1);
        assertEq(owner, seller);
        assertEq(sales, 0);
        assertEq(doc, DOC);
        assertEq(label, LABEL);
        assertEq(bridge().lastVm(), 1);
        assertEq(bridge().lastTarget(), RECEIPTS);
        assertEq(
            string(bridge().lastPayload()),
            string.concat(
                '{"record":{"note":"TD1 reg p=1 owner=', _hex40(seller), " rec=", _hex8(DOC), '"}}'
            )
        );
        assertEq(td.receiptReply(1, 0), bytes('{"id":1}'));
    }

    function test_registerRefusesAnyOtherKey() public {
        bytes memory m = td.signBytes(td.registerText(1, seller, DOC, LABEL));
        bytes memory s = sig(hex"bb02", m); // the seller's key, not the registrar's
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.register(seller, DOC, LABEL, s);
    }

    function test_registerSignatureIsBoundToOwnerAndPlot() public {
        bytes memory s = sig(hex"aa01", td.signBytes(td.registerText(1, seller, DOC, LABEL)));
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.register(buyerB, DOC, LABEL, s); // same signature, different owner
        td.register(seller, DOC, LABEL, s);
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.register(seller, DOC, LABEL, s); // replay: it now names plot 1, the next is plot 2
    }

    function test_registerRefusesUnregisteredOrUnprovenRegistrar() public {
        keys().setKey(registrar, "", false);
        bytes memory s = sig(hex"aa01", td.signBytes(td.registerText(1, seller, DOC, LABEL)));
        vm.expectRevert(abi.encodeWithSelector(TitleDeed.KeyNotRegistered.selector, registrar));
        td.register(seller, DOC, LABEL, s);
        keys().setKey(registrar, hex"aa01", false);
        vm.expectRevert(abi.encodeWithSelector(TitleDeed.KeyNotProven.selector, registrar));
        td.register(seller, DOC, LABEL, s);
    }

    function test_labelCannotFakeALineOfTheSignedText() public {
        vm.expectRevert(TitleDeed.BadLabel.selector);
        td.register(seller, DOC, "plot 7\nprice: 0.000001 QOR", "");
        vm.expectRevert(TitleDeed.BadLabel.selector);
        td.register(seller, DOC, 'x"}},"fail":{"', "");
        vm.expectRevert(TitleDeed.BadLabel.selector);
        td.register(seller, DOC, "", "");
    }

    // --------------------------------------------------------------- sales

    function test_saleMovesTitleMoneyAndReceiptTogether() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory s = offer(id, 0, buyerA, PRICE, deadline);

        vm.prank(buyerA);
        td.buy{value: PRICE}(id, 0, deadline, DEED, s);

        (address owner, uint64 sales, bytes32 doc,) = td.plot(id);
        assertEq(owner, buyerA);
        assertEq(sales, 1);
        assertEq(doc, DEED);
        assertEq(seller.balance, PRICE);
        assertEq(buyerA.balance, 10 ether - PRICE);
        assertEq(bridge().calls(), 2);
        assertEq(
            string(bridge().lastPayload()),
            string.concat(
                '{"record":{"note":"TD1 sale p=1 n=1 from=', _hex40(seller), " to=", _hex40(buyerA),
                " uqor=1500000 d=", _hex8(DEED), '"}}'
            )
        );
        assertEq(td.receiptReply(id, 1), bytes('{"id":2}'));
    }

    function test_doubleSaleSecondBuyerKeepsTheirMoney() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        // The seller signs two offers for the same plot, to two buyers.
        bytes memory toA = offer(id, 0, buyerA, PRICE, deadline);
        bytes memory toB = offer(id, 0, buyerB, PRICE, deadline);

        vm.prank(buyerA);
        td.buy{value: PRICE}(id, 0, deadline, DEED, toA);

        vm.prank(buyerB);
        vm.expectRevert(abi.encodeWithSelector(TitleDeed.TitleAlreadyMoved.selector, 0, 1));
        td.buy{value: PRICE}(id, 0, deadline, DEED, toB);

        assertEq(buyerB.balance, 10 ether, "buyer B's money never moved");
        (address owner,,,) = td.plot(id);
        assertEq(owner, buyerA);
        assertEq(bridge().calls(), 2, "no receipt for the refused sale");
    }

    function test_offerIsBoundToTheBuyer() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory toA = offer(id, 0, buyerA, PRICE, deadline);
        vm.prank(buyerB);
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.buy{value: PRICE}(id, 0, deadline, DEED, toA);
    }

    function test_offerIsBoundToThePriceAndDeed() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory s = offer(id, 0, buyerA, PRICE, deadline);
        vm.startPrank(buyerA);
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.buy{value: 1 ether}(id, 0, deadline, DEED, s);
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.buy{value: PRICE}(id, 0, deadline, keccak256("another deed"), s);
        vm.stopPrank();
    }

    function test_forgedSellerSignatureIsRefused() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        // An attacker with the seller's classical key, but not the seller's ML-DSA-87 key.
        bytes memory forged = sig(hex"dead", td.signBytes(td.offerText(id, 0, buyerB, PRICE, deadline, DEED)));
        vm.prank(buyerB);
        vm.expectRevert(TitleDeed.BadPqcSignature.selector);
        td.buy{value: PRICE}(id, 0, deadline, DEED, forged);
    }

    function test_oldOfferDiesWhenTitleComesBack() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory first = offer(id, 0, buyerA, PRICE, deadline);
        vm.prank(buyerA);
        td.buy{value: PRICE}(id, 0, deadline, DEED, first);
        // buyer A sells it back to the seller
        vm.deal(seller, 10 ether);
        bytes memory back = offer(id, 1, seller, PRICE, deadline);
        vm.prank(seller);
        td.buy{value: PRICE}(id, 1, deadline, DEED, back);
        // the seller owns it again; buyer A's first offer is still dead
        vm.prank(buyerA);
        vm.expectRevert(abi.encodeWithSelector(TitleDeed.TitleAlreadyMoved.selector, 0, 2));
        td.buy{value: PRICE}(id, 0, deadline, DEED, first);
    }

    function test_expiredOfferIsRefused() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory s = offer(id, 0, buyerA, PRICE, deadline);
        vm.warp(deadline + 1);
        vm.prank(buyerA);
        vm.expectRevert(TitleDeed.OfferExpired.selector);
        td.buy{value: PRICE}(id, 0, deadline, DEED, s);
    }

    function test_badPrices() public {
        uint256 id = registerPlot(seller);
        uint256 deadline = block.timestamp + 1 hours;
        vm.startPrank(buyerA);
        vm.expectRevert(TitleDeed.BadPrice.selector);
        td.buy{value: 0}(id, 0, deadline, DEED, "");
        vm.expectRevert(TitleDeed.BadPrice.selector);
        td.buy{value: 1}(id, 0, deadline, DEED, ""); // not a whole uqor
        vm.stopPrank();
    }

    function test_unknownPlot() public {
        vm.prank(buyerA);
        vm.expectRevert(TitleDeed.NoSuchPlot.selector);
        td.buy{value: PRICE}(7, 0, block.timestamp, DEED, "");
    }

    function test_sellerRefusingPaymentUndoesTitleAndReceipt() public {
        RefusingSeller rs = new RefusingSeller();
        keys().setKey(address(rs), hex"ee05", true);
        uint256 id = registerPlot(address(rs));
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory s = offer(id, 0, buyerA, PRICE, deadline);
        uint256 callsBefore = bridge().calls();
        vm.prank(buyerA);
        vm.expectRevert(TitleDeed.PaymentFailed.selector);
        td.buy{value: PRICE}(id, 0, deadline, DEED, s);
        (address owner, uint64 sales,,) = td.plot(id);
        assertEq(owner, address(rs));
        assertEq(sales, 0);
        assertEq(bridge().calls(), callsBefore, "the Native receipt was undone too");
        assertEq(buyerA.balance, 10 ether);
    }

    // ------------------------------------------------------------- drills

    function test_drillRevertsBothLanes() public {
        uint256 id = registerPlot(seller);
        uint256 callsBefore = bridge().calls();
        vm.expectRevert(TitleDeed.DrillReverted.selector);
        td.drill(id);
        (address owner,,,) = td.plot(id);
        assertEq(owner, seller);
        assertEq(bridge().calls(), callsBefore);
    }

    function test_nativeRefusalRevertsEvmSide() public {
        uint256 id = registerPlot(seller);
        vm.expectRevert();
        td.drillNativeRefuses(id);
        (address owner,,,) = td.plot(id);
        assertEq(owner, seller);
    }

    function test_inactiveBridgeIsAnError() public {
        vm.etch(BRIDGE, hex"");
        bytes memory m = td.signBytes(td.registerText(1, seller, DOC, LABEL));
        bytes memory s = sig(hex"aa01", m);
        vm.expectRevert(TitleDeed.BridgeNotActive.selector);
        td.register(seller, DOC, LABEL, s);
    }

    // --------------------------------------------------- text and lengths

    function test_offerTextIsWhatTheSellerReads() public {
        uint256 id = registerPlot(seller);
        string memory t = td.offerText(id, 0, buyerA, PRICE, 1764633600, DEED);
        assertEq(
            t,
            string.concat(
                "Title Deed: sale offer\n",
                "registry: 0x", _hex40(address(td)), "\n",
                "plot: 1 (", LABEL, ")\n",
                "sale number: 1\n",
                "seller: 0x", _hex40(seller), "\n",
                "buyer: 0x", _hex40(buyerA), "\n",
                "price: 1.500000 QOR\n",
                "valid until: 1764633600 (unix time)\n",
                "deed sha256: ", _b32(DEED)
            )
        );
        assertEq(td.signBytes("hi"), bytes("qorechain-msg-v1|qorechain-diana|hi"));
    }

    function test_longestReceiptNoteFits() public {
        // plot 999, sale 999, the top price: the note must stay within 140 characters
        vm.store(address(td), bytes32(uint256(2)), bytes32(uint256(998))); // plotCount
        assertEq(td.plotCount(), 998);
        uint256 id = registerPlot(seller);
        assertEq(id, 999);
        uint256 top = td.MAX_PRICE();
        vm.deal(buyerA, top);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory s = offer(id, 0, buyerA, top, deadline);
        vm.prank(buyerA);
        td.buy{value: top}(id, 0, deadline, DEED, s);
        bytes memory note = bridge().lastPayload();
        assertLe(note.length - bytes('{"record":{"note":""}}').length, 140 - 2); // n=1 here; n up to 999 adds 2
    }

    // ------------------------------------------------------------ helpers

    bytes16 private constant HEXCHARS = "0123456789abcdef";

    function _hexN(bytes32 v, uint256 n) private pure returns (string memory) {
        bytes memory out = new bytes(n * 2);
        for (uint256 i; i < n; ++i) {
            out[2 * i] = HEXCHARS[uint8(v[i]) >> 4];
            out[2 * i + 1] = HEXCHARS[uint8(v[i]) & 0x0f];
        }
        return string(out);
    }

    function _hex40(address a) private pure returns (string memory) {
        return _hexN(bytes32(bytes20(a)), 20);
    }

    function _hex8(bytes32 v) private pure returns (string memory) {
        return _hexN(v, 4);
    }

    function _b32(bytes32 v) private pure returns (string memory) {
        return _hexN(v, 32);
    }
}
