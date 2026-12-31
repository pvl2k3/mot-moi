"""Tìm câu báo ghi âm trong tiếng thu được. Câu báo nhỏ hơn tiếng người nói nhiều (khoảng 16 dB), nên không so độ to
mà so nhịp to nhỏ từng khúc 20 ms với chính tệp ghi-am.wav, sau khi bỏ nốt 1000 Hz của bên kia."""
import math, os, struct, wave
N = 320; CO = [math.cos(2 * math.pi * 1000 * k / 16000) for k in range(N)]; SI = [math.sin(2 * math.pi * 1000 * k / 16000) for k in range(N)]
def du(x):
    """Độ to phần còn lại của từng khúc 20 ms sau khi bỏ nốt 1000 Hz"""
    r = []
    for d in range(0, len(x) - N + 1, N):
        k = x[d:d + N]; a = sum(p * q for p, q in zip(k, CO)); b = sum(p * q for p, q in zip(k, SI)); r.append(math.sqrt(max(0, sum(v * v for v in k) - 2 * (a * a + b * b) / N) / N))
    return r
def mau():
    with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../android/assets/ghi-am.wav')) as w: return du(struct.unpack(f'<{w.getnframes()}h', w.readframes(w.getnframes())))
def khop(d):
    """d: độ to từng khúc 20 ms. Trả (giống tới đâu, 0 tới 1; ở giây thứ mấy)"""
    m = mau(); n = len(m); mt = sum(m) / n; mm = [v - mt for v in m]; me = math.sqrt(sum(v * v for v in mm)); tot = (0, 0)
    for i in range(0, len(d) - n + 1):
        k = d[i:i + n]; t = sum(k) / n; e = math.sqrt(sum((v - t) ** 2 for v in k)); c = sum((v - t) * u for v, u in zip(k, mm)) / (e * me) if e else 0; tot = max(tot, (round(c, 3), round(i / 50, 2)))
    return tot
