"""Quay màn hình lúc bong bóng mở và thu rồi đo từng khung hình: ảnh đại diện có lúc nào biến mất không, có đi thẳng một mạch tới chỗ không, nền phía sau có chớp sáng không.
Ảnh thử x1 có nửa màu lam (40, 150, 220) mà hai ảnh kia không có, nên tìm nó bằng màu. Cần opencv-python-headless."""
import subprocess, time
LAM = (40, 150, 220)

def quay(ra, giay, lam, cho=1.3):
    """Quay giay giây, đợi máy quay chạy rồi mới làm việc cần quay. Trả lại kết quả của lam."""
    c = 'su 0 rm -f /sdcard/quay.mp4; w=$(wm size | tail -1 | grep -o "[0-9]*x[0-9]*"); a=${w%x*}; b=${w#*x}; r=$(dumpsys input | grep -m1 -oE "SurfaceOrientation: [0-9]" | grep -o "[0-9]$"); [ "$r" = 1 -o "$r" = 3 ] && { t=$a; a=$b; b=$t; }; ' f'screenrecord --size $((a / 4 * 2))x$((b / 4 * 2)) --bit-rate 6000000 --time-limit {giay} /sdcard/quay.mp4'
    p = subprocess.Popen(['adb', 'shell', c], stdout=subprocess.PIPE, stderr=subprocess.STDOUT); time.sleep(cho); r = lam(); loi = p.communicate(timeout=giay + 40)[0].decode('utf-8', 'replace').strip(); time.sleep(.5)
    k = subprocess.run(['adb', 'pull', '/sdcard/quay.mp4', ra], capture_output=True, text=True)
    if k.returncode: raise AssertionError(f'không quay được màn hình: {loi} {k.stderr}')
    return r

def doc(tep, dem=(.4, .075), tu=.5):
    """Từng khung hình: mili giây, tâm và số điểm ảnh của mảng màu lam lớn nhất (theo phần của màn hình), độ sáng ở điểm dem. Chỉ tìm ở phần màn hình bên phải tu, vì đầu khung chat bên trái cũng có ảnh này."""
    import cv2, numpy as np
    v = cv2.VideoCapture(tep); kq = []
    while True:
        ms = v.get(cv2.CAP_PROP_POS_MSEC); co, h = v.read()
        if not co: break
        H, W = h.shape[:2]; m = (np.abs(h.astype(int) - np.array(LAM[::-1])).max(axis=2) < 34).astype('uint8'); n, _, tk, tam = cv2.connectedComponentsWithStats(m, connectivity=8); x = y = s = 0
        l = [i for i in range(1, n) if tam[i][0] > W * tu]
        if l: i = max(l, key=lambda i: tk[i, cv2.CC_STAT_AREA]); s = int(tk[i, cv2.CC_STAT_AREA]); x, y = tam[i][0] / W, tam[i][1] / H
        px, py = int(dem[0] * W), int(dem[1] * H); kq.append((ms, x, y, s / (W * W), float(h[max(0, py - 3):py + 4, max(0, px - 3):px + 4].mean())))
    v.release(); return kq

def xet(kq, mo):
    """mo: đang mở (bong bóng bay lên hàng, nền tối dần) hay đang thu. Trả lại số liệu và danh sách chỗ sai."""
    sai = [k for k in kq if k[3] < .0008]
    if len(kq) < 4: return {'khung': len(kq)}, ['quay được quá ít khung hình']
    a, b = kq[0], kq[-1]; lech = lambda k, c: abs(k[1] - c[1]) + abs(k[2] - c[2]); dau = next((i for i, k in enumerate(kq) if lech(k, a) > .012 or abs(k[4] - a[4]) > 9), 0); cuoi = next((i for i in range(len(kq) - 1, -1, -1) if lech(kq[i], b) > .012 or abs(kq[i][4] - b[4]) > 9), 0) + 1; d = kq[max(0, dau - 1):cuoi + 1]; hong = []
    if sai: hong.append(f'{len(sai)} khung hình không thấy ảnh đại diện, từ {sai[0][0]:.0f} ms')
    if abs(a[2] - b[2]) < .05: hong.append(f'ảnh không đổi chỗ: {a[1:3]} rồi {b[1:3]}')
    huong = 1 if b[2] > a[2] else -1; lui = [(round(p[0]), round((p[2] - q[2]) * huong, 3)) for p, q in zip(d, d[1:]) if (p[2] - q[2]) * huong > .02]
    if lui: hong.append(f'ảnh đi giật lùi {lui}')
    chop = [(round(q[0]), round(p[4]), round(q[4])) for p, q in zip(d, d[1:]) if (q[4] - p[4]) * (1 if mo else -1) > 14]
    if chop: hong.append(f'nền chớp ngược chiều {chop}')
    a, b = [tuple(float(v) for v in k) for k in (a, b)]; return {'khung': len(d), 'ms': round(d[-1][0] - d[0][0]), 'hut': round(max(q[0] - p[0] for p, q in zip(d, d[1:]))) if len(d) > 1 else 0, 'sang': (round(a[4]), round(b[4])), 'tu': tuple(round(v, 2) for v in a[1:3]), 'toi': tuple(round(v, 2) for v in b[1:3]), 'con': len(kq) - 1 - cuoi}, hong

def khac(tep, tu_cuoi, o):
    """Hình lúc còn cách cuối tu_cuoi khung và hình cuối khác nhau mấy phần trong ô o (x0, y0, x1, y1 theo phần màn hình)"""
    import cv2, numpy as np
    v = cv2.VideoCapture(tep); l = []
    while True:
        co, h = v.read()
        if not co: break
        H, W = h.shape[:2]; l.append(h[int(o[1] * H):int(o[3] * H), int(o[0] * W):int(o[2] * W)].astype(int))
    v.release(); a, b = l[max(0, len(l) - 1 - tu_cuoi)], l[-1]; return float((np.abs(a - b).max(axis=2) > 40).mean())
