"""Deterministic UTF-8 byte tokenizer for Arabic and multilingual text."""
class AstroTokenizer:
    PAD = 0
    BOS = 1
    EOS = 2
    BYTE_OFFSET = 3
    VOCAB_SIZE = 259

    def encode(self, text: str, *, add_special_tokens: bool = True) -> list[int]:
        ids = [byte + self.BYTE_OFFSET for byte in str(text).encode("utf-8", errors="replace")]
        return ([self.BOS] + ids + [self.EOS]) if add_special_tokens else ids

    def decode(self, ids: list[int], *, skip_special_tokens: bool = True) -> str:
        payload = bytearray()
        for raw in ids:
            token = int(raw)
            if self.BYTE_OFFSET <= token < self.VOCAB_SIZE:
                payload.append(token - self.BYTE_OFFSET)
        return payload.decode("utf-8", errors="replace")
