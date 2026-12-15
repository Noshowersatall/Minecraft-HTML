# splice new game code into a file that carries embedded assets: python3 splice.py OLD_WITH_ASSETS NEW_DIST OUT
import sys
old, new, out = sys.argv[1:4]
s = open(old, encoding='utf-8').read(); t = open(new, encoding='utf-8').read()
def parts(x):
    st = x.find('<style>'); se = x.find('</style>', st)
    a = x.find('<script id="shared-src">'); a2 = a + len('<script id="shared-src">'); b = x.find('</script>', a2)
    c = x.find('<script>', b); c2 = c + len('<script>'); d = x.find('</script>', c2)
    return st, se, a2, b, c2, d
S = parts(s); T = parts(t)
res = s[:S[0]] + t[T[0]:T[1]] + s[S[1]:S[2]] + t[T[2]:T[3]] + s[S[3]:S[4]] + t[T[4]:T[5]] + s[S[5]:]
open(out, 'w', encoding='utf-8').write(res)
print('ok', len(s), len(res))
