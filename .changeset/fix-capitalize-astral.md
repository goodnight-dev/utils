---
'@goodnight-dev/string': patch
---

Fix `capitalize` skipping a first letter outside the Basic Multilingual Plane.
It read the first character with `charAt(0)`, which returns one UTF-16 code unit
— only half of a surrogate pair — so cased letters above U+FFFF (Deseret, Osage,
Adlam, and others) were never uppercased: `capitalize('𐐼𐐯𐑅𐐨𐑉𐐯𐐻')` returned its
input unchanged. The first character is now a full code point. Results for ASCII
and all other Basic Multilingual Plane input are unchanged.
