"""Quay màn hình lúc bong bóng mở và thu rồi đo từng khung hình: ảnh đại diện có lúc nào biến mất không, có đi thẳng một mạch tới chỗ không, nền phía sau có chớp sáng không.
Ảnh thử x1 có nửa màu lam (40, 150, 220) mà hai ảnh kia không có, nên tìm nó bằng màu. Cần opencv-python-headless."""
import subprocess, time
LAM = (40, 150, 220)

def quay(ra, giay, lam, cho=.6):
    """Quay giay giây (cộng 2 giây cho máy quay khởi động), đợi tệp phim có dữ liệu (máy quay đã chạy) rồi mới làm việc cần quay. Trả lại kết quả của lam."""
    giay += 2; c = 'su 0 rm -f /sdcard/quay.mp4; w=$(wm size | tail -1 | grep -o "[0-9]*x[0-9]*"); a=${w%x*}; b=${w#*x}; r=$(dumpsys input | grep -m1 -oE "SurfaceOrientation: [0-9]" | grep -o "[0-9]$"); [ "$r" = 1 -o "$r" = 3 ] && { t=$a; a=$b; b=$t; }; c=4; [ $((a < b ? a : b)) -lt 700 ] && c=2; ' f'screenrecord --size $((a / c * 2))x$((b / c * 2)) --bit-rate 6000000 --time-limit {giay} /sdcard/quay.mp4'
    p = subprocess.Popen(['adb', 'shell', c], stdout=subprocess.PIPE, stderr=subprocess.STDOUT); het = time.time() + 5
    while time.time() < het and (subprocess.run(['adb', 'shell', 'stat -c %s /sdcard/quay.mp4 2>/dev/null'], capture_output=True, text=True).stdout.strip() or '0') == '0': time.sleep(.1)
    time.sleep(cho); r = lam(); loi = p.communicate(timeout=giay + 40)[0].decode('utf-8', 'replace').strip(); time.sleep(.5)
    k = subprocess.run(['adb', 'pull', '/sdcard/quay.mp4', ra], capture_output=True, text=True)
    if k.returncode: raise AssertionError(f'không quay được màn hình: {loi} {k.stderr}')
    return r

def doc(tep, dem=(.4, .075), lech=34):
    """Từng khung hình: mili giây, tâm và số điểm ảnh của mảng màu lam lớn nhất (theo phần của màn hình), độ sáng ở điểm dem, và có mấy ảnh đại diện cỡ lớn cùng lúc.
    Ảnh ở đầu khung chat cũng có màu này nhưng nhỏ hơn nhiều (chưa tới nửa), nên lấy mảng lớn nhất là trúng ảnh đang bay. lech: màu được lệch bao nhiêu, ảnh không phải cuộc đang mở thì tối hơn."""
    import cv2, numpy as np
    v = cv2.VideoCapture(tep); kq = []
    while True:
        ms = v.get(cv2.CAP_PROP_POS_MSEC); co, h = v.read()
        if not co: break
        H, W = h.shape[:2]; R = min(H, W) ** 2; x = y = s = 0; mo = 1
        for mo in (1, .85, .698):  # Android 13 trên máy ảo có lúc phủ một lớp tối 30% lên mọi app: khi đó màu và độ sáng đều còn 0,7, quy về như thường rồi mới so
            m = (np.abs(h.astype(int) - np.array(LAM[::-1]) * mo).max(axis=2) < lech * mo).astype('uint8'); n, _, tk, tam = cv2.connectedComponentsWithStats(m, connectivity=8); l = sorted(range(1, n), key=lambda i: -tk[i, cv2.CC_STAT_AREA])
            if l and tk[l[0], cv2.CC_STAT_AREA] / R > TO: break
        else: mo = 1
        if l: s = int(tk[l[0], cv2.CC_STAT_AREA]); x, y = tam[l[0]][0] / W, tam[l[0]][1] / H
        px, py = int(dem[0] * W), int(dem[1] * H); kq.append((ms, float(x), float(y), s / R, float(h[max(0, py - 3):py + 4, max(0, px - 3):px + 4].mean()) / mo, sum(tk[i, cv2.CC_STAT_AREA] / R > TO for i in l)))
    v.release(); return kq
TO = .0052  # ảnh đại diện trên hàng hay trong bong bóng: 0,0072 tới 0,0079. Ảnh ở đầu khung chat: khoảng 0,0035.

def lau(l, het):
    """Các chỗ sai liền nhau kéo dài lâu nhất bao nhiêu mili giây, tính tới khung hình kế tiếp. l: [(ms, sai hay không)]"""
    m = 0; tu = None
    for ms, s in l + [(het, False)]:
        if s and tu is None: tu = ms
        elif not s and tu is not None: m = max(m, ms - tu); tu = None
    return round(m)

def xet(kq, mo):
    """mo: đang mở (bong bóng bay lên hàng, nền tối dần) hay đang thu. Trả lại số liệu và danh sách chỗ sai.
    Máy ảo không có card hình, mỗi giây chỉ vẽ được chừng mười khung, nên một khung lẻ tối hơn hay còn sót bóng cũ thì chỉ ghi lại, kéo dài mới tính là hỏng."""
    if len(kq) < 4: return {'khung': len(kq)}, ['quay được quá ít khung hình']
    a, b = kq[0], kq[-1]; lech = lambda k, c: abs(k[1] - c[1]) + abs(k[2] - c[2]); khacA = lambda k, c: lech(k, c) > .012 or abs(k[4] - c[4]) > 9
    dau = next((i for i, k in enumerate(kq) if khacA(k, a)), 0); cuoi = next((i for i in range(len(kq) - 1, -1, -1) if khacA(kq[i], b)), 0) + 1; d = kq[max(0, dau - 1):cuoi + 1]; hong = []
    mat = [k for k in kq if k[3] < TO]
    if mat: hong.append(f'{len(mat)} khung hình không thấy ảnh đại diện, từ {mat[0][0]:.0f} ms')
    if abs(a[2] - b[2]) < .05: hong.append(f'ảnh không đổi chỗ: {a[1:3]} rồi {b[1:3]}')
    huong = 1 if b[2] > a[2] else -1; lui = [(round(p[0]), round((p[2] - q[2]) * huong, 3)) for p, q in zip(d, d[1:]) if (p[2] - q[2]) * huong > .02 and p[5] < 2 and q[5] < 2]
    if lui: hong.append(f'ảnh đi giật lùi {lui}')
    het = kq[-1][0]; sang, toi = max(a[4], b[4]), min(a[4], b[4])
    # đang mở: đã tối đi rồi thì không được sáng bật lại. Đang thu: khung còn nằm yên trên hàng thì nền chưa được sáng, nó sáng theo ảnh bay đi.
    if mo: i = next((i for i, k in enumerate(kq) if k[4] < toi + (sang - toi) * .35), len(kq)); chop = lau([(k[0], k[4] > toi + (sang - toi) * .35) for k in kq[i:]], het) if i < len(kq) else 0
    else: chop = lau([(k[0], k[4] > toi + (sang - toi) * .5 and lech(k, a) < .012) for k in kq], het)
    if chop: hong.append(f'nền chớp sáng {chop} ms')
    qua = lau([(k[0], k[4] < toi - 5) for k in kq], het) if sum(k[4] < toi - 5 for k in kq) > 3 else 0  # vài khung lẻ thì là máy ảo vẽ một khung hết ba, bốn trăm mili giây; máy thật là một nhịp không ai thấy
    chong = lau([(k[0], k[5] > 1) for k in kq], het)
    if qua > 350: hong.append(f'nền tối quá mức {qua} ms')
    if chong > 350: hong.append(f'hai bong bóng cùng lúc {chong} ms')
    return {'khung': len(d), 'ms': round(d[-1][0] - d[0][0]), 'hut': round(max(q[0] - p[0] for p, q in zip(d, d[1:]))) if len(d) > 1 else 0, 'sang': (round(a[4]), round(b[4])), 'tu': tuple(round(v, 2) for v in a[1:3]), 'toi': tuple(round(v, 2) for v in b[1:3]), 'con': len(kq) - 1 - cuoi, 'toi qua': qua, 'hai bong': chong}, hong

def khac(tep, tu_cuoi, o):
    """Hình lúc còn cách cuối tu_cuoi khung và hình cuối khác nhau mấy phần trong ô o (x0, y0, x1, y1 theo phần màn hình)"""
    import cv2, numpy as np
    v = cv2.VideoCapture(tep); l = []
    while True:
        co, h = v.read()
        if not co: break
        H, W = h.shape[:2]; l.append(h[int(o[1] * H):int(o[3] * H), int(o[0] * W):int(o[2] * W)].astype(int))
    v.release(); a, b = l[max(0, len(l) - 1 - tu_cuoi)], l[-1]; return float((np.abs(a - b).max(axis=2) > 40).mean())
