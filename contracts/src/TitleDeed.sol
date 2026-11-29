// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

/// QoreChain precompiles (active on the qorechain-diana testnet).
interface IQorePQC {
    /// ML-DSA-87 (FIPS 204) verification: 2592-byte key, 4627-byte signature.
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external view returns (bool valid);

    /// The ML-DSA-87 key an account registered on chain.
    function pqcKeyStatus(address account)
        external view returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}

/// @title TitleDeed
/// @notice A land registry where a plot changes hands only in the same
/// transaction as the buyer's money, and every change of title writes a public
/// receipt on QoreChain Native (the qday-receipts contract) through the
/// cross-VM bridge. If any part fails (the seller's signature, the payment or
/// the Native receipt), nothing changes on either lane.
///
/// Every change of title needs an ML-DSA-87 signature, checked here with the
/// pqcVerify precompile against the key the signer registered on chain:
///   - a new title needs the registrar's signature,
///   - a sale needs the current owner's signature over the exact offer.
/// A stolen secp256k1 (classical) key alone can therefore create, move or
/// resell nothing.
///
/// The signed bytes follow QoreX message signing (QoreSign message-signing-v1):
/// "qorechain-msg-v1|" + chain id + "|" + text. The text is plain English, so a
/// seller signing in the QoreX wallet reads exactly what they agree to.
contract TitleDeed {
    IQorePQC internal constant PQC_VERIFY = IQorePQC(0x0000000000000000000000000000000000000a01);
    IQorePQC internal constant PQC_KEYS = IQorePQC(0x0000000000000000000000000000000000000a02);
    /// The cross-VM bridge precompile.
    address public constant BRIDGE = 0x0000000000000000000000000000000000000901;
    /// Target VM 1 = QoreChain Native (CosmWasm).
    uint8 public constant NATIVE = 1;
    /// Prices are whole uqor (1 QOR = 10^6 uqor = 10^18 wei on the EVM lane).
    uint256 public constant WEI_PER_UQOR = 1e12;
    /// Keeps the Native receipt note within qday-receipts' 140 characters.
    uint256 public constant MAX_PRICE = 1e9 * WEI_PER_UQOR; // 1,000 QOR
    uint256 public constant MAX_NOTE = 140;

    struct Plot {
        address owner;
        uint64 sales;
        bytes32 docHash;
        string label;
    }

    /// The account whose ML-DSA-87 key signs new titles.
    address public immutable registrar;
    /// The Native receipt book (qor1...), on the bridge allowlist.
    string public receipts;
    /// The native chain id the signatures are bound to, e.g. "qorechain-diana".
    string public chainName;
    uint256 public plotCount;

    mapping(uint256 => Plot) internal _plots;
    /// The Native bridge reply for each title event: index 0 is the
    /// registration, index n the n-th sale. It carries the receipt id.
    mapping(uint256 => mapping(uint256 => bytes)) public receiptReply;

    event PlotRegistered(uint256 indexed plotId, address indexed owner, bytes32 docHash, string label, bytes nativeReply);
    event Sold(
        uint256 indexed plotId,
        uint256 indexed sale,
        address indexed seller,
        address buyer,
        uint256 price,
        bytes32 deedHash,
        bytes nativeReply
    );

    error KeyNotRegistered(address account);
    error KeyNotProven(address account);
    error BadPqcSignature();
    error NoSuchPlot();
    error TitleAlreadyMoved(uint256 expectedSale, uint256 actualSale);
    error OfferExpired();
    error BadPrice();
    error BadLabel();
    error BridgeCallFailed(bytes reason);
    error BridgeNotActive();
    error PaymentFailed();
    error DrillReverted();
    error NoteTooLong();

    constructor(address registrar_, string memory receipts_, string memory chainName_) {
        registrar = registrar_;
        receipts = receipts_;
        chainName = chainName_;
    }

    // ------------------------------------------------------------------ views

    function plot(uint256 plotId)
        external view returns (address owner, uint64 sales, bytes32 docHash, string memory label)
    {
        Plot storage p = _plots[plotId];
        return (p.owner, p.sales, p.docHash, p.label);
    }

    /// The text the registrar signs to create plot `plotId`.
    function registerText(uint256 plotId, address owner, bytes32 docHash, string memory label)
        public view returns (string memory)
    {
        return string.concat(
            "Title Deed: register a plot\n",
            "registry: ", _addr(address(this)), "\n",
            "plot: ", _dec(plotId), "\n",
            "label: ", label, "\n",
            "owner: ", _addr(owner), "\n",
            "record sha256: ", _b32(docHash)
        );
    }

    /// The text the owner of `plotId` signs to sell it to `buyer`. It names the
    /// current owner and the sale number, so it dies as soon as the title moves.
    function offerText(uint256 plotId, uint256 sale, address buyer, uint256 price, uint256 deadline, bytes32 deedHash)
        public view returns (string memory)
    {
        Plot storage p = _plots[plotId];
        return string.concat(
            string.concat(
                "Title Deed: sale offer\n",
                "registry: ", _addr(address(this)), "\n",
                "plot: ", _dec(plotId), " (", p.label, ")\n",
                "sale number: ", _dec(sale + 1), "\n"
            ),
            string.concat(
                "seller: ", _addr(p.owner), "\n",
                "buyer: ", _addr(buyer), "\n",
                "price: ", _qor(price), " QOR\n",
                "valid until: ", _dec(deadline), " (unix time)\n",
                "deed sha256: ", _b32(deedHash)
            )
        );
    }

    /// The exact bytes an ML-DSA-87 key signs for `text` (QoreX message signing).
    function signBytes(string memory text) public view returns (bytes memory) {
        return bytes(string.concat("qorechain-msg-v1|", chainName, "|", text));
    }

    // ---------------------------------------------------------------- actions

    /// Create a title. Anyone may submit; the registrar's ML-DSA-87 signature authorises it.
    function register(address owner, bytes32 docHash, string calldata label, bytes calldata registrarSig)
        external returns (uint256 plotId)
    {
        _checkLabel(bytes(label));
        plotId = plotCount + 1;
        _requirePq(registrar, registrarSig, signBytes(registerText(plotId, owner, docHash, label)));

        plotCount = plotId;
        _plots[plotId] = Plot({owner: owner, sales: 0, docHash: docHash, label: label});

        bytes memory reply = _record(
            string.concat("TD1 reg p=", _dec(plotId), " owner=", _hex40(owner), " rec=", _hex8(docHash))
        );
        receiptReply[plotId][0] = reply;
        emit PlotRegistered(plotId, owner, docHash, label, reply);
    }

    /// Buy plot `plotId` with the owner's signed offer. msg.value is the price.
    /// In one transaction: the title moves to the buyer, the Native receipt is
    /// written, and the seller is paid. Any failure undoes all three.
    function buy(uint256 plotId, uint256 sale, uint256 deadline, bytes32 deedHash, bytes calldata sellerSig)
        external payable
    {
        Plot storage p = _plots[plotId];
        address seller = p.owner;
        if (seller == address(0)) revert NoSuchPlot();
        if (p.sales != sale) revert TitleAlreadyMoved(sale, p.sales);
        if (block.timestamp > deadline) revert OfferExpired();
        if (msg.value == 0 || msg.value % WEI_PER_UQOR != 0 || msg.value > MAX_PRICE) revert BadPrice();
        _requirePq(seller, sellerSig, signBytes(offerText(plotId, sale, msg.sender, msg.value, deadline, deedHash)));

        // Effects first: the offer cannot be used again, even by reentrancy.
        uint64 n = p.sales + 1;
        p.owner = msg.sender;
        p.sales = n;
        p.docHash = deedHash;

        bytes memory reply = _record(
            string.concat(
                "TD1 sale p=", _dec(plotId), " n=", _dec(n),
                " from=", _hex40(seller), " to=", _hex40(msg.sender),
                " uqor=", _dec(msg.value / WEI_PER_UQOR), " d=", _hex8(deedHash)
            )
        );
        receiptReply[plotId][n] = reply;
        emit Sold(plotId, n, seller, msg.sender, msg.value, deedHash, reply);

        (bool ok,) = seller.call{value: msg.value}("");
        if (!ok) revert PaymentFailed();
    }

    /// Rollback drill, always reverts: moves the title to 0xdead and writes a
    /// real Native receipt, then fails. Afterwards neither lane has changed.
    function drill(uint256 plotId) external {
        Plot storage p = _plots[plotId];
        if (p.owner == address(0)) revert NoSuchPlot();
        p.owner = address(0xdead);
        _record(string.concat("TD1 drill p=", _dec(plotId), " this receipt must not exist"));
        revert DrillReverted();
    }

    /// Rollback drill from the other side: moves the title, then the Native
    /// contract refuses ({"fail":{}}), so the EVM change is undone too.
    function drillNativeRefuses(uint256 plotId) external {
        Plot storage p = _plots[plotId];
        if (p.owner == address(0)) revert NoSuchPlot();
        p.owner = address(0xdead);
        _callNative(bytes('{"fail":{}}'));
    }

    // -------------------------------------------------------------- internals

    function _requirePq(address signer, bytes calldata sig, bytes memory message) internal view {
        (bool registered,, bytes memory pubkey, bool proven) = PQC_KEYS.pqcKeyStatus(signer);
        if (!registered || pubkey.length == 0) revert KeyNotRegistered(signer);
        if (!proven) revert KeyNotProven(signer);
        if (!PQC_VERIFY.pqcVerify(pubkey, sig, message)) revert BadPqcSignature();
    }

    function _record(string memory note) internal returns (bytes memory) {
        if (bytes(note).length > MAX_NOTE) revert NoteTooLong();
        return _callNative(bytes(string.concat('{"record":{"note":"', note, '"}}')));
    }

    function _callNative(bytes memory payload) internal returns (bytes memory) {
        (bool ok, bytes memory ret) =
            BRIDGE.call(abi.encodeWithSignature("executeCrossVMCall(uint8,string,bytes)", NATIVE, receipts, payload));
        if (!ok) revert BridgeCallFailed(ret);
        // Where the precompile is not active, a call "succeeds" with no data.
        if (ret.length == 0) revert BridgeNotActive();
        if (ret.length >= 64 && uint256(bytes32(ret)) == 32) return abi.decode(ret, (bytes));
        return ret;
    }

    /// 1 to 80 printable ASCII characters, no quote, backslash or line break,
    /// so a label can never fake a line of the text a signer reads.
    function _checkLabel(bytes memory s) internal pure {
        if (s.length == 0 || s.length > 80) revert BadLabel();
        for (uint256 i; i < s.length; ++i) {
            bytes1 b = s[i];
            if (b < 0x20 || b > 0x7e || b == '"' || b == "\\") revert BadLabel();
        }
    }

    bytes16 private constant HEX = "0123456789abcdef";

    function _hexN(bytes32 v, uint256 nBytes) private pure returns (string memory) {
        bytes memory out = new bytes(nBytes * 2);
        for (uint256 i; i < nBytes; ++i) {
            out[2 * i] = HEX[uint8(v[i]) >> 4];
            out[2 * i + 1] = HEX[uint8(v[i]) & 0x0f];
        }
        return string(out);
    }

    function _hex40(address a) internal pure returns (string memory) {
        return _hexN(bytes32(bytes20(a)), 20);
    }

    function _addr(address a) internal pure returns (string memory) {
        return string.concat("0x", _hex40(a));
    }

    function _b32(bytes32 v) internal pure returns (string memory) {
        return _hexN(v, 32);
    }

    function _hex8(bytes32 v) internal pure returns (string memory) {
        return _hexN(v, 4);
    }

    function _dec(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        for (uint256 t = v; t != 0; t /= 10) ++len;
        bytes memory out = new bytes(len);
        for (; v != 0; v /= 10) out[--len] = bytes1(uint8(48 + (v % 10)));
        return string(out);
    }

    /// wei to "1.500000" (6 decimals: prices are whole uqor).
    function _qor(uint256 wei_) internal pure returns (string memory) {
        uint256 uqor = wei_ / WEI_PER_UQOR;
        string memory frac = _dec(uqor % 1e6);
        while (bytes(frac).length < 6) frac = string.concat("0", frac);
        return string.concat(_dec(uqor / 1e6), ".", frac);
    }
}
