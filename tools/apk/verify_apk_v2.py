#!/usr/bin/env python3
"""
معلم‌یار — بازرسی مستقل «APK Signature Scheme v2» بدون نیاز به Android SDK
طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵

چرا این ابزار؟
  بازار هنگام بارگذاری نسخه جدید خطای
      CHUNKED_SHA256 digest mismatch (APK integrity check failed)
  داد. این خطا یعنی «محتوای فایل با چیزی که امضا پوشش داده یکی نیست» — یعنی فایل
  پس از امضا تغییر کرده یا در انتقال خراب شده. برای اینکه بتوانیم **پیش از تحویل**
  مطمئن شویم فایل سالم است، این‌جا الگوریتم رسمی v2 را خودمان بازسازی می‌کنیم:
     ۱) پیدا کردن APK Signing Block و بلوک v2
     ۲) محاسبهٔ «chunked SHA-256» روی سه بخش فایل (محتوا، پوشهٔ مرکزی، EOCD)
     ۳) مقایسه با digest ثبت‌شده در امضا
     ۴) بررسی امضای رمزنگاری روی «signed data» با کلید گواهی + چاپ اثر انگشت گواهی

اجرا:  python3 tools/apk/verify_apk_v2.py build-out/moallemyar-1.1.19-32-release.apk
خروج ۰ = سالم · ۱ = خراب/نامعتبر
"""
from __future__ import annotations

import hashlib
import struct
import sys
import zipfile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa

SIG_BLOCK_MAGIC = b'APK Sig Block 42'
V2_BLOCK_ID = 0x7109871A
CHUNK = 1048576  # ۱ مگابایت طبق مستندات
EOCD_SIG = b'PK\x05\x06'

HASH_BY_ALGO = {
    0x0101: hashes.SHA256(), 0x0102: hashes.SHA512(),
    0x0103: hashes.SHA256(), 0x0104: hashes.SHA512(),
    0x0201: hashes.SHA256(), 0x0202: hashes.SHA512(),
    0x0301: hashes.SHA256(),
    0x0421: hashes.SHA256(), 0x0423: hashes.SHA256(), 0x0425: hashes.SHA256(),
}


def u32(b: bytes, o: int) -> int:
    return struct.unpack_from('<I', b, o)[0]


def u64(b: bytes, o: int) -> int:
    return struct.unpack_from('<Q', b, o)[0]


def len_prefixed(buf: bytes, off: int) -> tuple[bytes, int]:
    """یک بلوک طول‌دار (u32 length + payload) می‌خواند و (payload, offset بعدی) برمی‌گرداند."""
    n = u32(buf, off)
    start = off + 4
    return buf[start:start + n], start + n


def len_prefixed_seq(buf: bytes, off: int) -> tuple[list[bytes], int]:
    """دنبالهٔ طول‌دار: u32 total + (u32 len + payload)*"""
    total = u32(buf, off)
    end = off + 4 + total
    items: list[bytes] = []
    p = off + 4
    while p < end:
        item, p = len_prefixed(buf, p)
        items.append(item)
    return items, end


def find_eocd(raw: bytes) -> int:
    """آخرین امضای EOCD را در ۶۴KB آخر می‌گردد (کامنت ZIP می‌تواند تا ۶۵۵۳۵ بایت باشد)."""
    tail_start = max(0, len(raw) - (65535 + 22))
    idx = raw.rfind(EOCD_SIG, tail_start)
    if idx < 0:
        raise SystemExit('❌ EOCD (پایان پوشهٔ مرکزی ZIP) پیدا نشد؛ فایل APK/ZIP معتبر نیست.')
    return idx


def find_signing_block(raw: bytes, cd_offset: int) -> tuple[int, bytes]:
    """APK Signing Block درست پیش از پوشهٔ مرکزی است."""
    if cd_offset < 32:
        raise SystemExit('❌ پوشهٔ مرکزی در جای غیرمنتظره است.')
    if raw[cd_offset - 16:cd_offset] != SIG_BLOCK_MAGIC:
        raise SystemExit('❌ APK Signing Block ندارد (امضای v2/v3 روی فایل نیست).')
    size = u64(raw, cd_offset - 24)
    block_start = cd_offset - size - 8
    if block_start < 0:
        raise SystemExit('❌ اندازهٔ APK Signing Block نامعتبر است.')
    return block_start, raw[block_start:cd_offset]


def v2_block(block: bytes) -> bytes:
    """بلوک v2 را از دل APK Signing Block بیرون می‌کشد."""
    pos = 8  # از روی «size» رد می‌شویم
    end = len(block) - 24
    while pos < end:
        pair_len = u64(block, pos)
        pos += 8
        pair = block[pos:pos + pair_len]
        pos += pair_len
        block_id = u32(pair, 0)
        if block_id == V2_BLOCK_ID:
            return pair[4:]
    raise SystemExit('❌ بلوک «APK Signature Scheme v2» در فایل نیست.')


def chunked_digest(raw: bytes, block_start: int, cd_offset: int, cd_size: int, eocd_offset: int, algo: hashes.HashAlgorithm) -> bytes:
    """
    محاسبهٔ digest طبق مستندات اندروید:
      بخش ۱: محتوای فایل تا ابتدای Signing Block
      بخش ۲: پوشهٔ مرکزی
      بخش ۳: EOCD با فیلد «آفست پوشهٔ مرکزی» که به ابتدای Signing Block اشاره می‌کند
    هر بخش به قطعه‌های ۱MB شکسته می‌شود؛ برای هر قطعه:
        digest_i = HASH(0xa5 ‖ طول‌قطعه(u32) ‖ قطعه)
    و در پایان:  HASH(0x5a ‖ تعداد‌قطعه(u32) ‖ digest_1 ‖ … ‖ digest_n)
    """
    eocd = bytearray(raw[eocd_offset:])
    struct.pack_into('<I', eocd, 16, block_start)  # آفست پوشهٔ مرکزی → ابتدای بلوک امضا

    sections = [
        memoryview(raw)[:block_start],
        memoryview(raw)[cd_offset:cd_offset + cd_size],
        memoryview(bytes(eocd)),
    ]
    chunk_digests: list[bytes] = []
    for sec in sections:
        view = bytes(sec)
        for i in range(0, len(view), CHUNK):
            piece = view[i:i + CHUNK]
            h = hashlib.new(algo.name)
            h.update(b'\xa5')
            h.update(struct.pack('<I', len(piece)))
            h.update(piece)
            chunk_digests.append(h.digest())

    top = hashlib.new(algo.name)
    top.update(b'\x5a')
    top.update(struct.pack('<I', len(chunk_digests)))
    for d in chunk_digests:
        top.update(d)
    return top.digest()


def verify(path: str) -> int:
    raw = open(path, 'rb').read()
    print(f'فایل: {path}')
    print(f'اندازه: {len(raw):,} بایت · SHA-256 فایل: {hashlib.sha256(raw).hexdigest()}')

    eocd_offset = find_eocd(raw)
    cd_size = u32(raw, eocd_offset + 12)
    cd_offset = u32(raw, eocd_offset + 16)
    block_start, block = find_signing_block(raw, cd_offset)
    print(f'APK Signing Block: {len(block):,} بایت در آفست {block_start:,}')

    payload = v2_block(block)
    signers, _ = len_prefixed_seq(payload, 0)
    if not signers:
        raise SystemExit('❌ هیچ امضاکننده‌ای در بلوک v2 نیست.')
    print(f'امضاکننده‌ها: {len(signers)}')

    ok_all = True
    for idx, signer in enumerate(signers, 1):
        signed_data, p = len_prefixed(signer, 0)
        signatures, _ = len_prefixed_seq(signer, p)
        pubkey_der, _ = len_prefixed(signer, _)

        digests, dp = len_prefixed_seq(signed_data, 0)
        certs, _ = len_prefixed_seq(signed_data, dp)

        expected: dict[int, bytes] = {}
        for rec in digests:
            algo_id = u32(rec, 0)
            value, _ = len_prefixed(rec, 4)
            expected[algo_id] = value

        print(f'\n— امضاکنندهٔ #{idx}')
        for algo_id, value in expected.items():
            algo = HASH_BY_ALGO.get(algo_id)
            if algo is None:
                print(f'   الگوریتم 0x{algo_id:04x}: پشتیبانی نمی‌شود (رد شد)')
                continue
            actual = chunked_digest(raw, block_start, cd_offset, cd_size, eocd_offset, algo)
            same = actual == value
            ok_all &= same
            print(f'   digest {algo.name.upper()} (0x{algo_id:04x}): {"✅ مطابق" if same else "❌ مغایر"}')
            if not same:
                print(f'      انتظار (در امضا): {value.hex()}')
                print(f'      محاسبه‌شده (فایل): {actual.hex()}')

        # امضای رمزنگاری روی «signed data»
        if certs:
            cert = x509.load_der_x509_certificate(certs[0])
            public_key = cert.public_key()
            print(f'   گواهی: {cert.subject.rfc4514_string()}')
            print(f'   اثر انگشت SHA-256 گواهی: {cert.fingerprint(hashes.SHA256()).hex()}')
            print(f'   اعتبار گواهی: {cert.not_valid_before_utc:%Y-%m-%d} → {cert.not_valid_after_utc:%Y-%m-%d}')
        else:
            public_key = serialization.load_der_public_key(pubkey_der)

        sig_ok = False
        for rec in signatures:
            algo_id = u32(rec, 0)
            sig, _ = len_prefixed(rec, 4)
            algo = HASH_BY_ALGO.get(algo_id)
            if algo is None:
                continue
            try:
                if isinstance(public_key, rsa.RSAPublicKey):
                    public_key.verify(sig, signed_data, padding.PKCS1v15(), algo)
                elif isinstance(public_key, ec.EllipticCurvePublicKey):
                    public_key.verify(sig, signed_data, ec.ECDSA(algo))
                else:
                    continue
                sig_ok = True
                break
            except Exception:
                continue
        ok_all &= sig_ok
        print(f'   امضای رمزنگاری: {"✅ معتبر" if sig_ok else "❌ نامعتبر"}')

    # بررسی سلامت خودِ ZIP (CRC هر عضو) — خرابیِ انتقال اغلب این‌جا هم دیده می‌شود
    try:
        with zipfile.ZipFile(path) as zf:
            bad = zf.testzip()
        print(f'\nسلامت آرشیو ZIP: {"✅ همهٔ عضوها سالم" if bad is None else f"❌ عضو خراب: {bad}"}')
        ok_all &= bad is None
    except Exception as exc:  # noqa: BLE001
        print(f'\nسلامت آرشیو ZIP: ❌ {exc}')
        ok_all = False

    print('\n' + ('✅ امضا و محتوای فایل سالم است؛ آمادهٔ بارگذاری.' if ok_all else '❌ فایل با امضایش هم‌خوان نیست — دوباره دانلود/ساخت کن.'))
    return 0 if ok_all else 1


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit('استفاده: python3 tools/apk/verify_apk_v2.py <file.apk>')
    sys.exit(verify(sys.argv[1]))
