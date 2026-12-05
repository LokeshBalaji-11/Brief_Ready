import re
from typing import Optional, Tuple
def verify_quote(text: str, quote: Optional[str]) -> Optional[Tuple[int, int]]:
    if not quote:
        return None
    idx = text.find(quote)
    if idx != -1:
        return (idx, idx + len(quote))
    return None
