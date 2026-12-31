#!/usr/bin/env python3
"""Thử app thật trên máy ảo Android, với máy chủ giả may-gia.mjs và loa, micro của máy ảo qua gRPC (tieng.py).
Chạy: python3 may-ao.py <tệp apk> <thư mục để ảnh và nhật ký>. Cần adb nối tới một máy ảo mở bằng emulator -allow-host-audio -grpc 8554, node, grpcio-tools."""
import hashlib, json, math, os, re, struct, subprocess, sys, time, traceback, urllib.parse, urllib.request, xml.etree.ElementTree as ET
APK, RA = sys.argv[1], sys.argv[2]; os.makedirs(RA, exist_ok=True); GOI = 'vn.motmoi.app'; DAY = os.path.dirname(os.path.abspath(__file__)); KQ = []; so_anh = 0
sys.path.insert(0, f'{os.path.dirname(os.path.abspath(__file__))}/../../may-gia'); import cau_bao

def adb(*a, het=60, nhi=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=het); return r.stdout if nhi else (r.stdout + r.stderr).decode('utf-8', 'replace')
def sh(c, het=60): return adb('shell', c, het=het)
def shLai(c):
    """Lệnh chuẩn bị lúc máy ảo vừa mở: có khi đứng luôn cả phút, chạy lại là được"""
    for i in range(4):
        try: return sh(c)
        except subprocess.TimeoutExpired: print('   máy ảo đứng ở lệnh:', c, flush=True)
    return sh(c)
def L(k, **p): return json.load(urllib.request.urlopen(f'http://127.0.0.1:8081/{k}?' + urllib.parse.urlencode(p), timeout=10))
def tt(): return L('tt')
def nhat(tu=0): return L('nhat', tu=tu)
def moc(): return nhat(10**9)['n']
def lopMo():
    """Android 13 trên máy ảo có lúc bị phủ một lớp tối 30% lên mọi app. Thấy đúng màu đó thì chép lại máy đang vẽ những lớp nào, để biết của ai."""
    if SDK != 33 or os.path.exists(f'{RA}/lop-mo.txt'): return
    b = adb('exec-out', 'screencap', nhi=True); w, h = struct.unpack('<II', b[:8]); b = b[len(b) - w * h * 4:]; i = (int(h * .72) * w + int(w * .93)) * 4; m = tuple(b[i:i + 3])
    if not any(max(abs(x - y) for x, y in zip(m, c)) < 4 for c in ((178, 178, 178), (167, 170, 178))): return
    open(f'{RA}/lop-mo.txt', 'w').write(f'{time.strftime("%H:%M:%S")} màu {m}\n' + sh('dumpsys SurfaceFlinger')[:390000]); open(f'{RA}/lop-mo-2.txt', 'w').write(sh('dumpsys window displays')[:150000] + '\n=====\n' + sh('dumpsys activity activities')[:100000] + '\n=====\n' + sh('dumpsys SurfaceFlinger --list')[:60000]); print('   app bị phủ tối, đã chép lại', flush=True)
def anh(ten):
    global so_anh; lopMo(); so_anh += 1; open(f'{RA}/{so_anh:02d}-{ten}.png', 'wb').write(adb('exec-out', 'screencap', '-p', nhi=True))
def doi(f, giay=10, nhip=0.4):
    het = time.time() + giay; v = None
    while time.time() < het:
        try:
            v = f()
            if v: return v
        except Exception: pass
        time.sleep(nhip)
    return v if v else None
def ui():
    for _ in range(4):
        s = sh('uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && cat /sdcard/ui.xml')
        if '<hierarchy' in s:
            # máy ảo chậm thì phần khác của Android (System UI, Google) hay bị báo treo, hộp đó che mất app: bấm Wait. App của mình mà bị báo treo thì để nguyên cho hỏng.
            m = re.search(r'text="([^"]*)(?:isn.{1,6}t responding|keeps stopping)"', s)
            if m and 'Một mối' not in m[1]:
                w = re.search(r'text="(?:Wait|Close app)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s[s.index('text="Wait"') if 'text="Wait"' in s else 0:]); print('   máy ảo treo:', m[1], flush=True)
                if w: x = list(map(int, w.groups())); sh(f'input tap {(x[0] + x[2]) // 2} {(x[1] + x[3]) // 2}'); time.sleep(2); continue
            try: return [(n.get('text') or n.get('content-desc') or '', dict(n.attrib)) for n in ET.fromstring(s[s.index('<?xml'):].strip()).iter('node')]
            except ET.ParseError: pass
    return []
def giua(n): a = list(map(int, re.findall(r'\d+', n.get('bounds')))); return (a[0] + a[2]) // 2, (a[1] + a[3]) // 2
DUOI = r'(?:, \d+ tin chưa đọc)?(?:, đang hoạt động)?'  # lời app nói thêm sau tên trên hàng ảnh bong bóng
def tim(*mau, thu=0): l = [n for t, n in ui() if any(re.fullmatch(f'(?:{m}){DUOI}', t) for m in mau) and n.get('bounds') != '[0,0][0,0]']; return l[thu] if len(l) > thu else None  # bảng chia sẻ của Android 11 để sẵn mấy ô rỗng cùng tên, cỡ bằng 0
def cham(x, y): sh(f'input tap {x} {y}')
def bam(*mau, giay=12, thu=0):
    n = doi(lambda: tim(*mau, thu=thu), giay)
    if n is None: raise AssertionError(f'không thấy nút {mau}; đang có: {[t for t, _ in ui() if t][:25]}')
    for _ in range(4):  # bàn phím đang trượt lên thì nút còn chạy: đợi nó đứng yên rồi mới bấm
        m = tim(*mau, thu=thu)
        if m is None or m.get('bounds') == n.get('bounds'): break
        n = m
    cham(*giua(n)); return n
def oGo():
    """Ô gõ của trang thử. Từ Android 15 máy không cho biết mã ô trong trang web nữa, khi đó lấy ô nhập chữ duy nhất đang thấy."""
    def f(): l = [n for _, n in ui() if n.get('class') == 'android.widget.EditText' and n.get('bounds') != '[0,0][0,0]']; return next((n for n in l if n.get('resource-id') == 'chu'), l[-1] if l else None)
    n = doi(f, 10); dung(n is not None, 'không thấy ô gõ'); return n
def co(*mau, giay=10):
    if mau != ('Trang thử',): return doi(lambda: tim(*mau) is not None, giay)
    het = time.time() + giay  # Android 12 có lúc không trả chữ của trang web dù trên hình đã có đủ, khi đó hỏi thẳng trang
    while time.time() < het:
        if tim(*mau) is not None: return True
        try:
            if time.time() > het - giay + 5 and 'MainActivity' in tren() and jsv("document.visibilityState==='visible'?document.querySelector('h1').textContent:''") == 'Trang thử': return True
        except Exception: pass
        time.sleep(.4)
    return None
def manGoi(): return sh(f'dumpsys activity {GOI}/.GoiActivity')
def doc(giay=8): return doi(manGoi, giay)
def nutGoi(ten, giay=8):
    def f():
        m = re.search(r'NUT (\d+) (\d+) ' + re.escape(ten) + r'\s*$', manGoi(), re.M); return m and (int(m[1]), int(m[2]))
    v = doi(f, giay)
    if not v: raise AssertionError(f'màn hình gọi không có nút {ten}: ' + ' / '.join(re.findall(r'(?:NUT \d+ \d+|CHU) (.*)', manGoi())))
    cham(*v)
def tren(): return ' '.join(re.findall(r'(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*', sh('dumpsys activity activities')))
def thongBao(): return sh('dumpsys notification --noredact')
def coTB(chu, giay=8): return doi(lambda: chu in thongBao(), giay)
def dichVu(ten): return f'{GOI}/.{ten}' in sh(f'dumpsys activity services {GOI}')
def jsv(code, o=''):  # o='bong': chạy trong trang của bong bóng
    m = moc(); L('js', js=code, o=o); r = doi(lambda: [x['d'] for x in nhat(m)['l'] if x['k'] == 'trang' and x['d'].get('t') == 'lenh'], 6, .2); return r[-1]['v'] if r else None
def gio(): return sh("date +'%m-%d %H:%M:%S.000'").strip()
def cardHong(t, kieu):
    """Card tiếng của máy ảo Android 16 hay gãy ngay dưới hệ điều hành (tinycap thu thẳng từ nó cũng hụt). Lúc đó không đo được tiếng: app không sai, mà cũng chưa chứng minh được là đúng."""
    return int(sh(f"logcat -d -t '{t}' | grep -c 'pcm_{kieu}i failed'").strip() or 0) > 0
def khongDo(x): return f'KHÔNG ĐO ĐƯỢC {x} (card tiếng của máy ảo hỏng)'
def mic(t):
    d = tt()['dem']
    if d['dinh'] > 500: return f"đỉnh {d['dinh']}"
    if cardHong(t, 'read'): return khongDo('micro')
    r = sh('dumpsys audio | grep -i "pack:vn.motmoi" | tail -2').strip(); print('   ghi:', r, flush=True)
    if SDK >= 31 and d['dinh'] > 0: return f"micro máy ảo chỉ ra nhiễu nền, đỉnh {d['dinh']}, app nhận đủ"
    raise AssertionError(f'micro im: {d} {r}')
def loa(n, can, chu, t):
    """n: con số đo được, can: phải hơn chừng này"""
    if n > can: return f'{chu} {n:.0f}' if can > 1 else f'{chu} {n:.2f}'
    if cardHong(t, 'write'): return khongDo(chu)
    raise AssertionError(f'không nghe được {chu}: {n:.2f}')
def dung(x, chu=''):
    if not x: raise AssertionError(chu or 'không đúng')

class Tieng:
    """Ghi lại mọi thứ loa máy ảo phát ra, 16 kHz một kênh"""
    f = f'{RA}/loa.raw'
    @classmethod
    def bat(c): c.p = subprocess.Popen([sys.executable, f'{DAY}/tieng.py', c.f]); dung(doi(lambda: os.path.getsize(c.f) > 16000, 40), 'không lấy được tiếng loa của máy ảo')
    @classmethod
    def nay(c): return os.path.getsize(c.f) // 2 * 2
    @classmethod
    def doc(c, giay):
        with open(c.f, 'rb') as f: f.seek(max(0, c.nay() - int(giay * 16000) * 2)); b = f.read(int(giay * 16000) * 2)
        return struct.unpack(f'<{len(b) // 2}h', b)
    @staticmethod
    def to(x): return math.sqrt(sum(v * v for v in x) / max(1, len(x)))
    @staticmethod
    def not_(x, hz):
        """Phần năng lượng nằm ở đúng một nốt, 0 tới 1"""
        w = 2 * math.pi * hz / 16000; n = 800; co = [math.cos(w * k) for k in range(n)]; si = [math.sin(w * k) for k in range(n)]; t = e = 0
        for d in range(0, len(x) - n + 1, n):  # từng khúc 50 ms, để một chỗ hụt tiếng của máy ảo không làm lệch pha cả đoạn
            k = x[d:d + n]; r = sum(map(lambda a, b: a * b, k, co)); q = sum(map(lambda a, b: a * b, k, si)); t += 2 * (r * r + q * q) / n; e += sum(v * v for v in k)
        return t / e if e else 0

BAI, BOQUA = os.environ.get('BAI', ''), os.environ.get('BOQUA', ''); so_bai = 0  # BAI: chỉ chạy bốn bài đầu và các bài có tên khớp. BOQUA: bỏ các bài có tên khớp.
TIEP = ('Bong bóng: gõ', 'Bong bóng: nút lùi', 'Bong bóng: mở trong app')  # làm tiếp trên khung chat bài trước đang mở
def choHong(e):
    """Đúng câu lệnh bị hỏng, vì một dòng của bài thử có nhiều câu"""
    try:
        f = [x for x in traceback.extract_tb(e.__traceback__) if x.filename.endswith(('may-ao.py', 'muot.py')) and x.name not in ('dung', 'g')][0]; d = open(f.filename, 'rb').read().split(b'\n')[f.lineno - 1]
        return f'dòng {f.lineno}: ' + (d[f.colno:f.end_colno] if f.lineno == f.end_lineno else d.strip()).decode(errors='replace')[:220]
    except Exception as x: return f'không rõ ({x})'
def hienTrang(ten):
    """Bài hỏng: chép lại lúc đó máy đang có những chữ gì, cửa sổ nào, quyền nổi còn không, để khỏi phải đoán"""
    o = sh('uiautomator dump /sdcard/ui-hong.xml 2>&1; cat /sdcard/ui-hong.xml')
    open(f'{RA}/hien-trang.txt', 'a').write('\n'.join([f"===== {time.strftime('%H:%M:%S')} {ten}", 'trên cùng: ' + str(tren()), 'quyền nổi: ' + sh(f'appops get {GOI} SYSTEM_ALERT_WINDOW').strip(), 'cửa sổ: ' + ' | '.join(re.findall(r'Window #\d+ Window\{\S+ \S+ ([^}]+)\}', sh('dumpsys window windows')))[:900], 'chữ: ' + str([t for t in re.findall(r'(?:text|content-desc)="([^"]+)"', o)][:40]), 'uiautomator: ' + re.sub(r'\s+', ' ', re.sub(r'<.*', '', o, flags=re.S))[:300], 'lớp: ' + str(sorted(set(re.findall(r'class="([^"]+)"', o))))[:400], 'máy: ' + sh("logcat -d -v time -t 1500 | grep -E 'MotMoi|InputDispatcher|InputReader|PowerManagerService|DisplayPowerController|ActivityTaskManager|WindowManager|ViewRootImpl' | tail -45 | cut -c1-230"), '']) + '\n')
def thu(ten):
    def g(f):
        global so_bai; so_bai += 1
        if so_bai > 4 and (BAI and not re.search(BAI, ten) or BOQUA and re.search(BOQUA, ten)): return f
        t = time.time(); print(f'>> {ten}', flush=True)
        try:
            if re.match('(Bong bóng|Chia sẻ|Trang|Cập nhật):', ten) and not ten.startswith(TIEP): sach()
            r = f(); KQ.append((True, ten, r or '')); print(f'ĐẠT   {ten} ({time.time() - t:.0f}s) {r or ""}', flush=True)
        except Exception as e:
            KQ.append((False, ten, f'{type(e).__name__}: {e} [{choHong(e)}]')); print(f'HỎNG  {ten}: {type(e).__name__}: {e}\n      ở chỗ: {choHong(e)}', flush=True)
            try: anh('HONG-' + re.sub(r'\W+', '-', ten)[:40]); hienTrang(ten); treo()
            except Exception: pass
        return f
    return g
def treo():
    """App bị Android báo treo: chép lại lý do và chỗ các luồng đang đứng, rồi bấm Wait cho mấy bài sau còn chạy tiếp"""
    s = sh("logcat -d -v time | grep -A24 'ANR in %s' | cut -c1-260" % GOI)
    if 'ANR in' not in s: return
    t = sh(f"su 0 sh -c 'for f in $(ls -t /data/anr/* | head -5); do grep -q {GOI} $f && cat $f && break; done'"); luong = re.findall(r'"(?:main|RenderThread|Chrome_InProcGp|CrRendererMain|binder:[^"]*)" [\s\S]*?\n\n', t)
    open(f'{RA}/treo.txt', 'a').write(f'===== {time.strftime("%H:%M:%S")}\n{s}\n' + '\n'.join(re.findall(r'^Subject:.*', t, re.M)) + '\n' + '\n'.join(x[:3500] for x in luong[:8]) + '\n'); print('   TREO', (luong or [s])[0][:1500], flush=True)
    if tim('Wait') is not None: bam('Wait')
def mo(them=''): sh(f'am start -n {GOI}/.MainActivity {them}')
def anBP():
    if 'mInputShown=true' in sh('dumpsys input_method'): sh('input keyevent 4'); time.sleep(.6)
def coMan(): return tuple(map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]))
def nha(): sh('input keyevent 3')
def khung(giay): a = tt()['dem']['khung']; t = time.time(); time.sleep(giay); return (tt()['dem']['khung'] - a) / (time.time() - t)
def log():
    s = adb('logcat', '-d', '-v', 'time', het=120); open(f'{RA}/logcat.txt', 'a').write(s); return s
def donCuoc():
    if tt()['c']: L('het', ly='Đã kết thúc')
    time.sleep(2.5); sh('cmd statusbar collapse')

SDK = int(sh('getprop ro.build.version.sdk')); print('Android API', SDK, sh('dumpsys webviewupdate | grep -m1 "Current WebView"').strip())
may = subprocess.Popen(['node', f'{DAY}/../../may-gia/may-gia.mjs']); doi(tt, 10); Tieng.bat(); adb('logcat', '-c'); shLai('settings put system screen_off_timeout 1800000'); shLai('svc power stayon true'); shLai('settings put secure show_ime_with_hard_keyboard 1')
DIA = 'http://10.0.2.2:8080'
if 'Đánh thức' in BAI: L('day', bat=1)  # máy chủ có phần đánh thức ngay từ lúc cài, như người mới cài app
def tai(): return float(sh('cat /proc/loadavg').split()[0])
def yen(): t = time.time(); doi(lambda: tai() < 2.5, 300, 5); ui(); print(f'Đợi máy ảo rảnh {time.time() - t:.0f}s, tải còn {tai()}', flush=True)
yen()

@thu('Cài và mở lần đầu, hỏi địa chỉ máy chủ')
def _():
    r = adb('install', '-r', APK, het=180); dung('Success' in r, r); mo(); dung(co('Địa chỉ máy chủ', giay=90)); dung(co(r'tenban\.duckdns\.org')); anh('lan-dau')
if not KQ[0][0]: print('Không mở được app từ đầu, dừng luôn'); open(f'{RA}/ket-qua.txt', 'w').write(f'Android API {SDK}: không mở được app: {KQ[0][2]}\n'); log(); sys.exit(1)
@thu('Địa chỉ sai thì báo, đúng thì vào trang')
def _():
    def go(s):
        n = next(n for _, n in ui() if n.get('class') == 'android.widget.EditText'); cham(*giua(n)); doi(lambda: 'mInputShown=true' in sh('dumpsys input_method'), 10); time.sleep(1); sh('input keyevent 123'); sh('input keyevent ' + ' '.join(['67'] * 40)); sh(f"input text '{s}'"); time.sleep(.5)
    go('abc'); anBP(); bam('Vào app'); dung(co('Địa chỉ chưa đúng.*')); go('http://10.0.2.2:9'); anBP(); bam('Vào app'); dung(co('Không thấy máy chủ ở địa chỉ này.*', giay=20)); anh('dia-chi-sai'); go(DIA); anBP(); bam('Vào app'); dung(co('Đăng nhập thử', giay=30)); anh('trang-chua-vao')
HOI_QUYEN = 'Cho phép app chạy đủ tính năng'
def keo(tu, den, ms=400): w, h = coMan(); sh(f'input swipe {w // 2} {int(h * tu)} {w // 2} {int(h * den)} {ms}'); time.sleep(1)
def veHoi():
    """Từ trang cài đặt của máy lùi về màn hình hỏi quyền. Android 11 tắt app ngay khi vừa cho phép cài app, nên có lúc phải mở lại."""
    for _ in range(5):
        if tim(HOI_QUYEN) is not None: return
        if tim('Xong') is not None and 'BongCaiActivity' in tren(): bam('Xong'); time.sleep(1); continue
        if GOI not in tren() and 'ettings' not in tren(): sh(f'am start -n {GOI}/.QuyenActivity'); time.sleep(2); continue
        sh('input keyevent 4'); time.sleep(1.2)
    dung(co(HOI_QUYEN), tren())
def choNoi():
    """Cho Một mối hiện trên app khác, bấm tay như chủ máy: danh sách app, Một mối, công tắc"""
    time.sleep(1.5); anh('danh-sach-app-noi')
    if tim('Allow display over other apps') is None:
        for _ in range(8):
            if tim('Một mối') is not None: break
            keo(.75, .35)
        bam('Một mối'); time.sleep(1.5)
    anh('cong-tac-noi'); bam('Allow display over other apps'); time.sleep(1.5); dung('allow' in sh(f'appops get {GOI} SYSTEM_ALERT_WINDOW'), 'bật công tắc rồi mà chưa được'); veHoi()
@thu('Đăng nhập xong thì chờ cuộc gọi nền và hỏi quyền')
def _():
    bam('Đăng nhập thử'); dung(co(HOI_QUYEN, giay=20)); dung(tt()['nen'] == 1, tt()); anh('quyen')
@thu('Bấm cho phép từng quyền')
def _():
    da = []
    for _ in range(9):
        time.sleep(1.5); l = [t for t, _ in ui() if t]
        if 'Cho phép' not in l: keo(.75, .35); l = [t for t, _ in ui() if t]
        if 'Cho phép' not in l: break
        k = l.index('Cho phép'); da.append(l[k - 2] if k > 1 else '?'); bam('Cho phép'); time.sleep(2); n = tim('Allow', 'ALLOW', 'While using the app', 'Allow only while using the app')
        if n is not None: cham(*giua(n))
        elif tim('Allow from this source') is not None: anh('cho-cai-app'); bam('Allow from this source'); time.sleep(2); veHoi()
        elif 'BongCaiActivity' in tren(): anh('bong-cai-dat-chua-cho'); bam('Cho phép hiện trên app khác'); choNoi()
        elif re.search('verlay', tren()) or tim('Display over other apps', 'Allow display over other apps') is not None: choNoi()  # Android 14 mở trang này bằng SpaActivity
        elif tim(HOI_QUYEN) is None: anh('trang-cai-dat'); sh('input keyevent 4')
    print('   đã cho:', da, flush=True); keo(.35, .75)
    time.sleep(1); anh('quyen-xong'); dung(tim('Cho phép') is None, 'còn quyền chưa cho'); bam('Xong'); dung(co('Trang thử')); time.sleep(4); dung(tim('Trang thử') is not None, 'hỏi quyền lần nữa'); anh('trang')
@thu('Khung của trang khác không nạp được, không gọi được vào app')
def _():
    L('js', js="document.getElementById('khung').src='http://10.0.2.2:8081/khung'"); time.sleep(3); dung(L('sokhung')['n'] == 0); dung('Kẻ lạ' not in thongBao())
@thu('Bàn phím mở thì trang co lại')
def _():
    m = moc(); n = oGo(); cham(*giua(n)); r = doi(lambda: [x['d'] for x in nhat(m)['l'] if x['k'] == 'trang' and x['d'].get('t') == 'cao'], 8); anh('ban-phim'); dung(r, 'không co lại'); anBP(); return str(r[-1]['h'])
TEP, MUC = 'Báo giá đợt 1 (bản cuối).txt', '/sdcard/Download/Một mối'
def coTep(ten=''): return json.loads(jsv("hoi({v:'tepCo',ds:[{k:'1/0',ten:%s},{k:'1/7'},{k:'../../x'}]}).then(r=>JSON.stringify(r))" % json.dumps(ten)))
def moTep(k): return jsv("hoi({v:'tepMo',k:%s}).then(r=>String(r))" % json.dumps(k))
@thu('Tải tệp về máy, đúng tên tiếng Việt, báo tiến độ và nhớ tệp')
def _():
    dung(coTep() == {}, 'chưa tải mà đã báo có'); jsv("gui({v:'tepNghe',co:true}),window.__tep=[],1"); bam('Tải tệp'); r = doi(lambda: TEP in sh(f"ls '{MUC}'"), 90); dung(r, sh('ls -laR /sdcard/Download')); dung(doi(lambda: 'nội dung tệp thử' in sh(f"cat '{MUC}/{TEP}'"), 60), 'tệp tải về rỗng')
    dung(doi(lambda: "xong" in jsv('JSON.stringify(window.__tep)'), 20), jsv('JSON.stringify(window.__tep)')); dung(coTep() == {'1/0': 1}, str(coTep())); dung(coTep(TEP) == {'1/0': 1}, 'so tên hỏng'); dung(coTep('tệp khác.pdf') == {}, 'khác tên mà vẫn báo có'); return jsv('JSON.stringify(window.__tep)')
@thu('Nút thư mục: mở đúng thư mục Một mối, thấy tệp vừa tải')
def _():
    for k in ['1/7', '../../x', '/sdcard/Download', '']: dung(moTep(k) == 'false', f'mã bậy {k!r} mà vẫn mở')
    dung(GOI in tren(), 'app không ở trước'); r = moTep('1/0'); dung(r == 'true', r); a = doi(lambda: GOI not in tren() and tren(), 15); time.sleep(3); anh('mo-thu-muc'); thay = tim(re.escape(TEP), TEP[:-4].replace('(', '\\(').replace(')', '\\)') + '.*') is not None; muc = tim('Một mối', '.*Một mối.*') is not None; sh('input keyevent 4'); time.sleep(1); mo(); dung(a, 'không mở gì'); dung(co('Trang thử')); dung(thay, f'mở {a} mà không thấy tệp, thấy tên thư mục: {muc}'); return a[-120:]
@thu('Xoá tệp rồi thì biết là không còn')
def _(): sh(f"rm '{MUC}/{TEP}'"); time.sleep(2); dung(coTep() == {}, str(coTep())); dung(moTep('1/0') == 'false'); jsv("gui({v:'tepNghe',co:false}),1")
APG = 'vn.thu.gia'; XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
def tepGia(n):  # ruột các tệp của app giả, xem gia/src/vn/thu/gia/Kho.java
    co = {1: 2_000_003, 2: 786_432, 3: 300_001}[n]; return co, hashlib.md5(bytes((i * 31 + (i >> 8) + n * 7) & 255 for i in range(co))).hexdigest()
def nhanDuoc(t, giay=12): r = doi(lambda: re.findall(r'APPGIA\s*(?:\(\s*\d+\))?: (.*)', sh(f"logcat -d -t '{t}' -s APPGIA:I")), giay); return r[-1].strip().split('|') if r else None
def dungTep(r, viec, ten, k):
    m = L('tep', d=k); dung(r, 'app kia không nhận được gì'); dung(r[0].endswith(viec) and r[2] == ten and int(r[3]) == int(r[4]) == m['n'] and r[5] == m['md5'], f'{r} cần {ten} {m}'); return f'{r[1][:40]}, {r[4]} byte'
def tepCuoi(k): return next((x for x in reversed(json.loads(jsv('JSON.stringify(window.__tep||[])'))) if x['k'] == k and x['st'] != 'tai'), None)
def veApp(): sh(f'am force-stop {APG}'); mo(); dung(co('Trang thử'))
def lam(k, viec): t = gio(); jsv(f"window.__tep=[],taiLam('{k}','{viec}')"); return t
def hoi(v, k, ten=''): return jsv("hoi({v:%s,k:%s,ten:%s}).then(r=>String(r))" % (json.dumps(v), json.dumps(k), json.dumps(ten)))
@thu('Bấm mở tệp: tải xong mở liền bằng app của máy, đúng tên, đủ từng byte')
def _():
    r = adb('install', '-r', f'{DAY}/gia/ra/gia.apk', het=180); dung('Success' in r, r); jsv("gui({v:'tepNghe',co:true}),1"); t = lam('2/0', 'mo'); r = nhanDuoc(t, 40); dung(doi(lambda: APG in tren(), 8), tren()); anh('mo-lien'); kq = dungTep(r, '.VIEW', 'Khối lượng_ tầng 2.xlsx', '/f/2/0'); veApp(); x = tepCuoi('2/0'); dung(x and x['st'] == 'xong' and x.get('lam') == 'mo', x); return kq
@thu('Mở lại tệp đã có: không tải lại, sai tên hay sai mã thì không mở')
def _():
    n = sh(f"ls '{MUC}' | wc -l").strip(); t = gio(); dung(hoi('tepXem', '2/0', 'Khối lượng: tầng 2.xlsx') == 'mo'); dungTep(nhanDuoc(t), '.VIEW', 'Khối lượng_ tầng 2.xlsx', '/f/2/0'); veApp(); dung(sh(f"ls '{MUC}' | wc -l").strip() == n, 'tải thêm lần nữa')
    for k, ten in [('2/0', 'tệp khác.xlsx'), ('9/9', ''), ('../../x', ''), ('/sdcard/Download', '')]: dung(hoi('tepXem', k, ten) == '', k); dung(hoi('tepChia', k, ten) == 'false', k)
    dung(GOI in tren(), tren())
def coTep2(k): return json.loads(jsv("hoi({v:'tepCo',ds:[{k:%s}]}).then(r=>JSON.stringify(r))" % json.dumps(k)))
@thu('Tệp trong khung trợ lý (mã khác) cũng mở liền')
def _(): k = 'k' + 'ab12' * 6 + '/0'; t = lam(k, 'mo'); r = dungTep(nhanDuoc(t, 40), '.VIEW', 'Tệp hỏi trợ lý.xlsx', f'/f/{k}'); veApp(); dung(coTep2(k) == {k: 1}, 'không nhớ tệp'); return r
@thu('Bản vẽ dwg: mỗi app gọi loại tệp này một kiểu, thử tới khi có app chịu mở')
def _(): t = lam('3/0', 'mo'); r = nhanDuoc(t, 40); x = dungTep(r, '.VIEW', 'Mặt bằng tầng 1.dwg', '/f/3/0'); veApp(); return x
@thu('Bản vẽ dxf: chỉ đưa cho app ghi đích danh, không đưa cho app xem ảnh')
def _(): t = lam('9/0', 'mo'); r = nhanDuoc(t, 40); x = dungTep(r, '.VIEW', 'Sơ đồ điện.dxf', '/f/9/0'); dung(r[1] == 'image/vnd.dxf', r); veApp(); return x
@thu('Tệp psd, máy chỉ có app xem ảnh: nói là chưa có app mở được, không mở ra màn hình đen')
def _(): lam('10/0', 'mo'); x = doi(lambda: tepCuoi('10/0'), 40); time.sleep(2); a = tren(); veApp(); dung(x and x['st'] == 'xong' and x.get('lam') == 'thieu', x); dung(GOI in a, a)
@thu('Tệp apk: không cài, chỉ mở thư mục')
def _():
    lam('4/0', 'mo'); a = doi(lambda: GOI not in tren() and tren(), 40); time.sleep(2); a = tren(); anh('apk-mo-thu-muc'); veApp(); x = tepCuoi('4/0'); dung(x and x.get('lam') == 'muc', x); dung('nstaller' not in a, a); return a[-90:]
@thu('Máy không có app nào mở được: nói cho trang biết, đứng yên trong app')
def _(): lam('5/0', 'mo'); x = doi(lambda: tepCuoi('5/0'), 40); dung(x and x['st'] == 'xong' and x.get('lam') == 'thieu', x); dung(GOI in tren(), tren()); dung(hoi('tepXem', '5/0') == 'thieu')
@thu('Tệp chậm, chủ máy đã sang app khác: tải xong không nhảy ra')
def _():
    t = lam('6/0', 'mo'); time.sleep(2); nha(); time.sleep(1); a = tren(); dung(doi(lambda: 'Tệp chậm.xlsx' in sh(f"ls -s '{MUC}'"), 40)); time.sleep(12); dung(GOI not in tren() and APG not in tren(), tren()); dung(nhanDuoc(t, 1) is None, 'vẫn tự mở'); mo(); dung(co('Trang thử')); x = doi(lambda: tepCuoi('6/0'), 20); dung(x and x['st'] == 'xong' and not x.get('lam'), x)
def bangChia(): return doi(lambda: re.search(r'(Chooser|Resolver)\w*Activity', tren()), 15)
def keoBang(): w, h = coMan(); sh(f'input swipe {w // 2} {int(h * .7)} {w // 2} {int(h * .2)} 400'); time.sleep(1.5)
def timGia():  # Android 16 chỉ hiện năm app đầu, kéo bảng lên mới thấy hết
    for lan in range(4):
        n = doi(lambda: tim('App giả'), 12 if lan == 0 else 5)
        if n is not None: return n
        keoBang()
    raise AssertionError([x for x, _ in ui() if x][:25])
def chonGia(t):  # bấm App giả trong bảng chia sẻ của máy. Android 11 có lúc không nhận cú bấm vào chữ: ghi lại rồi bấm vào hình, sau đó kéo bảng lên
    for lan in range(3):
        if lan == 2: keoBang()
        n = timGia(); x, y = giua(n); cham(x, y - (100 if lan == 1 else 0)); r = nhanDuoc(t, 12)
        if r: return r
        print(f'   bấm App giả lần {lan + 1} không ăn: chữ ở {n.get("bounds")}; ' + ' '.join(f'{x or n["class"].split(".")[-1]}{n["bounds"]}' for x, n in ui() if n.get('clickable') == 'true')[:900], flush=True); anh('bam-khong-an')
@thu('Chia sẻ tệp ra app khác bằng bảng chia sẻ của máy, đủ từng byte')
def _():
    t = gio(); dung(hoi('tepChia', '2/0', 'Khối lượng: tầng 2.xlsx') == 'true'); dung(bangChia(), tren()); timGia(); anh('bang-chia-se'); dung(tim('Một mối') is None, 'bảng chia sẻ có cả Một mối'); dung(SDK < 34 or tim('Khối lượng_ tầng 2.*') is not None, f'bảng chia sẻ không hiện tên tệp: {[x for x, _ in ui() if x][:12]}'); r = dungTep(chonGia(t), '.SEND', 'Khối lượng_ tầng 2.xlsx', '/f/2/0'); veApp(); return r
@thu('Chia sẻ tệp chưa có trên máy: tải xong tự hiện bảng chia sẻ')
def _():
    t = lam('7/0', 'chia'); dung(doi(bangChia, 40), tren()); r = dungTep(chonGia(t), '.SEND', 'Dự toán.xlsx', '/f/7/0'); veApp(); x = tepCuoi('7/0'); dung(x and x['st'] == 'xong' and not x.get('lam'), x); return r
def coGia():
    if APG not in sh(f'pm list packages {APG}'): r = adb('install', '-r', f'{DAY}/gia/ra/gia.apk', het=180); dung('Success' in r, r)
def vao(kieu, them=''): sh(f'am start -n {APG}/.Gui --es kieu {kieu} {them}')
def coVao(giay=15): r = doi(lambda: jsv('window.__vao?JSON.stringify(window.__vao):""'), giay, 1); return json.loads(r) if r else None
def xongVao(): jsv("gui({v:'vaoXong',ma:window.__vao.ma}),window.__vao=null,window.__vaoLan=[],1")
@thu('App khác chia sẻ ba tệp vào: Một mối lên trước, trang đọc đủ từng byte')
def _():
    jsv('window.__vao=null,window.__vaoLan=[],1'); vao('nhieu'); dung(doi(lambda: GOI in tren(), 10), tren()); v = coVao(); dung(v, 'trang không được báo'); anh('chia-se-vao'); T = v['tep']; dung([x['ten'] for x in T[:2]] == ['Bảng khối lượng (đợt 2).xlsx', 'Ảnh hiện trường.jpg'] and T[2]['ten'].endswith('.png'), T); dung([x['size'] for x in T[:2]] == [2_000_003, 786_432] and T[0]['kieu'] == XL, T); r = []
    for n in range(3): x = jsv(f'docHet({n})').split(' '); dung((int(x[0]), x[1]) == tepGia(n + 1), f'tệp {n + 1}: {x}'); r.append(f'{x[0]} byte {x[2]} khúc')
    return ', '.join(r)
@thu('Trang tải lại giữa chừng thì đồ chia sẻ còn nguyên, trang báo xong rồi thì thôi')
def _():
    ma = coVao()['ma']; jsv("location.reload(),1"); time.sleep(2); dung(co('Trang thử')); v = coVao(); dung(v and v['ma'] == ma, v); x = jsv('docHet(1)').split(' '); dung((int(x[0]), x[1]) == tepGia(2), x); jsv("gui({v:'tepNghe',co:true}),1"); xongVao(); jsv("location.reload(),1"); time.sleep(3); dung(co('Trang thử')); dung(jsv('String(window.__vao)') in ('undefined', 'null'), 'báo xong rồi mà còn đưa lại')
@thu('App khác chia sẻ đoạn chữ và ảnh kèm chữ')
def _():
    vao('chu'); v = coVao(); dung(v and v['tep'] == [] and v['chu'] == 'Xem "giá" ở https://vi-du.example/a?b=1&c=2\ndòng hai', v); xongVao(); vao('mot'); v = coVao(); dung(v and v['chu'] == 'Ảnh tầng 3' and [x['ten'] for x in v['tep']] == ['Ảnh hiện trường.jpg'], v); xongVao()
@thu('Tệp chia sẻ vào mà app kia không cho đọc: báo rõ. Đường dẫn thẳng vào ruột app: không nhận')
def _():
    vao('hong'); v = coVao(); dung(v, 'không được báo'); r = jsv("docHet(0).catch(e=>'LỖI '+e.message)"); dung('Không đọc được tệp' in r, r); xongVao(); vao('la'); time.sleep(4); dung(GOI in tren(), tren()); dung(jsv('String(window.__vao)') == 'null', 'nhận cả đường dẫn thẳng')
    sh(f"am start -n {GOI}/.MainActivity -a android.intent.action.SEND -t text/plain --eu android.intent.extra.STREAM file:///data/data/{GOI}/shared_prefs/cai-dat.xml"); time.sleep(3); dung(jsv('String(window.__vao)') == 'null', 'nhận cả đường dẫn thẳng'); return r
@thu('App đang tắt hẳn, app khác chia sẻ vào: mở lên rồi nhận đủ, mở lại sau đó không nhận lần nữa')
def _():
    sh(f'am force-stop {GOI}'); time.sleep(1); vao('mot'); dung(co('Trang thử', giay=60)); v = coVao(30); dung(v and v['tep'][0]['ten'] == 'Ảnh hiện trường.jpg', v); x = jsv('docHet(0)').split(' '); dung((int(x[0]), x[1]) == tepGia(2), x); xongVao(); nha(); time.sleep(1); mo(); dung(co('Trang thử')); time.sleep(2); dung(jsv('String(window.__vao)') == 'null'); dung(doi(lambda: tt()['nen'] == 1, 30), 'đường chờ cuộc gọi không nối lại'); sh(f"am force-stop {APG}; rm -f '{MUC}'/*"); return x[0]
@thu('Chọn tệp để gửi')
def _():
    n = doi(lambda: next((n for t, n in ui() if n.get('resource-id') == 'tep' or re.match('Choose|No file|Chọn', t)), None), 8); dung(n is not None, 'không thấy ô chọn tệp'); cham(*giua(n)); r = doi(lambda: GOI not in tren() and tren(), 8); anh('chon-tep'); sh('input keyevent 4'); time.sleep(1); dung(r); dung(co('Trang thử'))
@thu('Liên kết ngoài mở bằng trình duyệt, không mở trong app')
def _():
    bam('Ra ngoài'); r = doi(lambda: GOI not in tren() and tren(), 10); dung(r); sh('am force-stop com.android.chrome'); mo(); dung(co('Trang thử')); return r[-90:]

def thuTT(): return json.loads(jsv('ttThu()'))
@thu('Thư mail trong khung: hiện chữ và hình, cuộn bằng tay')
def _():
    jsv("moThu('https://example.com/bao-gia'),1"); r = doi(lambda: (lambda x: x['hinh'] == [1] and x['cao'] > 900 and x)(thuTT()), 12); dung(r, 'thư không hiện đủ'); dung(r['chu'].startswith('Báo giá thử'), r); dung(co('Xem báo giá')); anh('thu'); w, _h = coMan()
    x, y = giua(tim('Xem báo giá')); sh(f'input swipe {w // 2} {y + 250} {w // 2} {y - 150} 250'); time.sleep(1.5); a = thuTT()['cuon']; dung(a > 60, f'không cuộn: {a}'); anh('thu-cuon'); sh(f'input swipe {w // 2} {y - 100} {w // 2} {y + 700} 200'); time.sleep(1.5); b = thuTT()['cuon']; dung(b < a, f'{a} rồi {b}'); return f"khung cao {r['cao']}, cuộn tới {a} rồi về {b}"
@thu('Thư mail trong khung: bấm địa chỉ mail thì trang tự xử, không rời app')
def _():
    jsv("document.getElementById('cuonthu').scrollTop=0"); bam('kho@vi-du.example'); time.sleep(2); r = thuTT(); dung(r['mail'] == 'mailto:kho@vi-du.example', r); dung(GOI in tren(), tren())
def moDia(t, nk=None):  # các địa chỉ mà app nhờ máy mở kể từ lúc t; nhật ký giấu phần đường dẫn nên mỗi bài dùng một tên miền riêng
    return re.findall(r'START u0 \{act=android\.intent\.action\.VIEW cat=\[android\.intent\.category\.BROWSABLE\] dat=(\S+) (?:xflg=\S+ )?cmp=', nk if nk is not None else sh(f"logcat -d -t '{t}'"))
def raNgoai(chu, dia):
    sh('am force-stop com.android.chrome'); t = gio(); bam(chu); r = doi(lambda: GOI not in tren() and tren(), 10); anh('ra-ngoai'); dung(r, 'không mở trình duyệt'); time.sleep(1); l = moDia(t); sh('am force-stop com.android.chrome'); mo(); dung(co(chu), 'trang app không còn như cũ'); dung(jsv('location.href').rstrip('/').endswith(':8080'), jsv('location.href')); dung(len(l) == 1 and dia in l[0], f'máy được nhờ mở {l}, cần đúng một lần {dia}'); return l[0]
@thu('Thư mail trong khung: liên kết mở bằng trình duyệt, trang app đứng yên')
def _(): jsv("window.__cu=1,moThu('https://thu.example.com/a'),1"); time.sleep(2); r = raNgoai('Xem báo giá', '//thu.example.com/'); dung(jsv('window.__cu') == '1' and thuTT()['hinh'] == [1], 'trang đã tải lại'); return r
@thu('Thư mail trong khung: cách chữa phía trang cho vỏ 1.0.0')
def _(): jsv("moThu('https://thu2.example.com/b',1),1"); time.sleep(2); r = raNgoai('Xem báo giá', '//thu2.example.com/'); dung(jsv('window.__cu') == '1', 'trang đã tải lại'); jsv("document.getElementById('cuonthu').remove(),1"); return r
@thu('Liên kết trong tin nhắn (cửa sổ mới) mở bằng trình duyệt, trang app đứng yên')
def _(): jsv("window.__cu=1,document.getElementById('cuonthu')?.remove(),1"); r = raNgoai('Liên kết trong tin', '//tin.example.com/'); dung(jsv('window.__cu') == '1', 'trang đã tải lại'); return r
@thu('Nút của trang mở t.me bằng window.open thì ra ngoài app, trang đứng yên')
def _(): jsv("window.__cu=1,document.getElementById('cuonthu')?.remove(),1"); r = raNgoai('Mở bằng mã', '//t.me/'); dung(jsv('window.__cu') == '1', 'trang đã tải lại'); return r
@thu('Liên kết cùng nhà mở cửa sổ mới thì vẫn ở trong app')
def _():
    jsv("(()=>{const a=document.querySelector('#n a');a.href='/?nha=1';a.textContent='Cùng nhà'})(),1"); time.sleep(1); bam('Cùng nhà'); dung(doi(lambda: 'nha=1' in (jsv('location.href') or ''), 10), 'không mở trong app'); dung(GOI in tren(), tren()); jsv("location.replace('/'),1"); dung(co('Liên kết trong tin'))

@thu('Gọi đi: nối tiếng, có tiếng tút')
def _():
    t = gio(); bam('Gọi thử'); dung(doi(lambda: (tt()['c'] or {}).get('st') == 'chuong' and tt()['tieng'], 12), tt()); d = tt()['dem']; dung(d['origin'] == DIA and d['cookie'], d); dung(dichVu('TiengService')); time.sleep(6); x = Tieng.doc(5); n = max(Tieng.not_(x[i:i + 1600], 425) for i in range(0, len(x) - 1600, 1600)); r = loa(n, .5, 'tiếng tút', t); anh('goi-di'); return r
@thu('Bên kia nghe máy: đọc câu báo ghi âm, nghe được bên kia')
def _():
    t = gio(); L('noi'); time.sleep(7); n, luc = cau_bao.khop(cau_bao.du(Tieng.doc(7.5))); time.sleep(2); y = Tieng.doc(2); m = Tieng.not_(y, 1000); r = loa(m, .6, 'bên kia', t); dung('KHÔNG' in r or n > .6, f'không thấy câu báo: chỉ giống {n}'); return f'câu báo giống tệp gốc {n}, bên kia {r}'
@thu('Micro gửi đều 50 khung một giây và có tiếng')
def _():
    t = gio(); k = khung(6); d = tt()['dem']; dung(46 <= k <= 54, f'{k:.1f} khung/giây'); dung(d['xin'] == 0); return f'{k:.1f} khung/giây, {mic(t)}'
@thu('Trang mở lại giữa cuộc gọi, hay báo nhầm là cuộc đã hết: tiếng vẫn chạy')
def _():
    a = tt(); so = a['c']['so']; L('js', js='location.reload()'); time.sleep(1); dung(doi(lambda: tt()['nghe'] == 1, 12)); time.sleep(3); dung(co('app giữ tiếng cuộc.*'), 'trang mới không biết app đang giữ tiếng')
    L('js', js="gui({v:'cuoc',c:{so:%d,st:'het',ly:'Cuộc gọi đã kết thúc'}})" % so); time.sleep(2.5); b = tt(); dung(b['tieng'] and b['c']['st'] == 'noi' and b['dem']['noi'] == a['dem']['noi'], b); k = khung(4); dung(k > 45, k)
@thu('Thông báo cuộc đang nói, bấm vào ra màn hình gọi')
def _():
    w, h = coMan(); x, ys = (.24, (.464, .55, .35)) if SDK < 31 else (.35, (.292,))
    for y in ys:  # Android 11 xếp thông báo tải tệp lên trên: nhiều tệp thì đẩy thông báo cuộc gọi xuống, không có tệp nào thì nó nằm trên cùng
        sh('cmd statusbar expand-notifications'); time.sleep(2); anh('thong-bao-dang-noi'); cham(int(w * x), int(h * y))
        if doi(lambda: 'GoiActivity' in tren(), 6): break
    # đồng hồ trong thông báo chạy liên tục nên uiautomator không đọc được, bấm theo chỗ đã thấy trên ảnh
    dung(doi(lambda: 'GoiActivity' in tren(), 8), tren()); time.sleep(1); anh('man-goi'); dung('Đang ghi âm' in manGoi(), manGoi()[-600:])
@thu('Tắt micro, bật lại, loa ngoài, dừng và ghi âm tiếp')
def _():
    nutGoi('Tắt micro'); dung(doi(lambda: tt()['c']['cam'], 5)); time.sleep(3); dung(tt()['dem']['dinh'] == 0, 'tắt micro mà vẫn gửi tiếng'); nutGoi('Bật micro'); t = gio(); doi(lambda: tt()['dem']['dinh'] > 500, 8); ghi = mic(t)
    nutGoi('Loa ngoài'); time.sleep(1.5); anh('loa-ngoai'); nutGoi('Loa ngoài'); nutGoi('Dừng ghi âm'); dung(doi(lambda: tt()['c']['ghi'] == 'nghi', 5)); nutGoi('Ghi âm tiếp'); dung(doi(lambda: tt()['c']['ghi'] == 'dang', 5)); return 'bật lại: ' + ghi
@thu('Tắt màn hình 25 giây, tiếng vẫn chạy')
def _():
    sh('input keyevent 223'); time.sleep(3); t = gio(); k = khung(22); sh('input keyevent 224'); dung(46 <= k <= 54, f'{k:.1f} khung/giây'); return f'{k:.1f} khung/giây, {mic(t)}'
@thu('Rớt đường tiếng thì tự nối lại')
def _():
    n = tt()['dem']['noi']; L('rot'); dung(doi(lambda: tt()['dem']['noi'] > n and tt()['tieng'], 8, .2)); time.sleep(3); k = khung(4); dung(k > 45, k)
@thu('Đang gọi thì mất Wi-Fi, chuyển sang mạng di động')
def _():
    m = moc(); n = tt()['dem']['noi']; sh('svc wifi disable'); r = doi(lambda: tt()['dem']['noi'] > n and tt()['tieng'], 20); t = doi(lambda: [x for x in nhat(m)['l'] if x['k'] == 'nghe' and x['nen']], 20); time.sleep(4); k = khung(4); sh('svc wifi enable'); time.sleep(6); dung(r, 'không nối lại tiếng'); dung(k > 45, k); dung(t, 'đường chờ nền không nối lại'); dung(doi(lambda: tt()['tieng'], 15)); return f'{k:.0f} khung/giây'
@thu('Mất máy chủ 8 giây rồi có lại')
def _():
    n = tt()['dem']['noi']; L('tatmay'); time.sleep(4); r = manGoi(); anh('mang-yeu'); time.sleep(4); L('momay'); dung(doi(lambda: tt()['dem']['noi'] > n and tt()['tieng'], 12)); dung('Mạng yếu' in r, r[-400:]); time.sleep(3); k = khung(4); dung(k > 45, k); dung(doi(lambda: tt()['nen'] == 1, 25), 'đường chờ nền chưa nối lại')
@thu('Bên kia cúp máy thì nhả micro, màn hình gọi tự đóng')
def _():
    m = moc(); L('het'); dung(doi(lambda: 'GoiActivity' not in tren(), 8), tren()); dung(doi(lambda: not dichVu('TiengService'), 6)); dung(doi(lambda: any(x['k'] == 'trang' and x['d'].get('t') == 'goi' and x['d'].get('goi') is None for x in nhat(m)['l']), 6), 'trang không được báo đã nhả tiếng')

@thu('Khoá máy bằng mã PIN, có người gọi: sáng màn hình, đổ chuông, nghe được mà không cần mở khoá')
def _():
    nha(); sh('locksettings set-pin 1234'); sh('input keyevent 223'); time.sleep(4); t0 = gio(); L('goitoi'); dung(doi(lambda: 'Awake' in sh('dumpsys power | grep mWakefulness='), 8), 'màn hình không sáng'); dung(doi(lambda: 'GoiActivity' in tren(), 6), tren()); time.sleep(3); to = Tieng.to(Tieng.doc(2.5)); anh('goi-toi-khoa-may'); chuong = loa(to, 50, 'chuông', t0)
    t = time.time()
    for lan in range(1, 6):  # máy ảo chậm: có lúc màn hình khoá còn che vài giây, bấm hụt thì bấm lại
        nutGoi('Nghe')
        if doi(lambda: (tt()['c'] or {}).get('st') == 'noi' and tt()['tieng'], 3): break
    dung((tt()['c'] or {}).get('st') == 'noi' and tt()['tieng'], tt()); lan = f'bấm Nghe {lan} lần, {time.time() - t:.0f} giây'; t1 = gio(); time.sleep(7); n = loa(Tieng.not_(Tieng.doc(2), 1000), .6, 'bên kia', t1); k = khung(4); m = mic(t1); anh('dang-noi-khoa-may'); dung(k > 45, k); nutGoi('Kết thúc'); dung(doi(lambda: tt()['c'] is None, 6)); time.sleep(3); anh('xong-khoa-may'); dung('showing=true' in sh('dumpsys window policy | grep -i -A3 keyguard') or 'mDreamingLockscreen=true' in sh('dumpsys window'), 'màn hình khoá không còn'); return f'{chuong}, {lan}, {n}, {k:.0f} khung/giây, {m}'
def dangKhoa(): return re.search(r'(?:mShowingLockscreen|mDreamingLockscreen|isKeyguardShowing|KeyguardShowing)=true', sh('dumpsys window') + sh('dumpsys activity activities')) is not None
def moKhoa():
    """Mở bằng mã PIN như người dùng, rồi mới bỏ mã"""
    sh('input keyevent 224'); time.sleep(1)
    if dangKhoa(): sh('wm dismiss-keyguard'); time.sleep(1.5); sh('input text 1234'); sh('input keyevent 66'); time.sleep(2)
    r = sh('locksettings clear --old 1234') + sh('locksettings set-disabled true'); time.sleep(1)
    for _ in range(3):
        if not dangKhoa(): break
        sh('input keyevent 223'); time.sleep(1.5); sh('input keyevent 224'); time.sleep(1); sh('wm dismiss-keyguard'); sh('input keyevent 82'); time.sleep(2)
    print('mở khoá:', ' / '.join(r.split('\n')), 'còn khoá:', dangKhoa(), flush=True)
@thu('Đang dùng máy, có người gọi: hiện nút trên cùng, từ chối được')
def _():
    donCuoc(); moKhoa(); nha(); time.sleep(1); L('goitoi', video=1); time.sleep(3); anh('goi-toi-dang-dung'); m = moc(); w, h = coMan(); n = tim('Decline', 'DECLINE', 'Từ chối', 'TỪ CHỐI'); cham(*(giua(n) if n is not None else (int(w * .285), int(h * .176)))); time.sleep(2); r = 'bấm Decline'
    if 'GoiActivity' in tren(): nutGoi('Từ chối'); r = 'bấm trượt nút vào thân thông báo, ra màn hình gọi rồi từ chối ở đó'  # uiautomator không thấy cửa sổ thông báo nổi nên phải bấm theo toạ độ
    dung(doi(lambda: any(x['k'] == 'cuocgoi/tat' for x in nhat(m)['l']), 6)); time.sleep(2); t = thongBao(); dung('Cuộc gọi nhỡ từ' not in t, 'tự từ chối mà báo nhỡ'); return r
@thu('Máy khác nghe trước thì thôi đổ chuông, không báo nhỡ')
def _():
    donCuoc(); L('goitoi'); dung(coTB('Đang gọi Zalo tới')); L('het', ly='Đã nghe trên máy khác'); dung(doi(lambda: 'Đang gọi Zalo tới' not in thongBao(), 6)); dung('Cuộc gọi nhỡ từ' not in thongBao())
@thu('Cuộc gọi nhỡ: báo lại, bấm vào ra đúng chỗ tin nhắn')
def _():
    # 4 cuộc nhỡ một lúc: từ 4 thông báo trở lên Android hay tự gom lại, bấm vào chỉ mở app
    mo(); jsv("location.hash='khac';1"); nha(); dem = lambda: thongBao().count('Cuộc gọi nhỡ từ Nguyễn Thử Máy')
    for _ in range(4): donCuoc(); c = dem(); L('goitoi'); dung(coTB('Đang gọi Zalo tới')); L('het', ly='Cuộc gọi nhỡ'); dung(doi(lambda: dem() > c, 10), 'không báo nhỡ')
    s = thongBao(); gom = sorted(set(re.findall(r'\|' + re.escape(GOI) + r'\|\d+\|[^|\s]*(?:ranker_group|Aggregate)[^|\s]*', s))); sh('cmd statusbar expand-notifications'); time.sleep(4); anh('nho'); bam('Cuộc gọi nhỡ từ Nguyễn Thử Máy'); dung(co('#tin-z2:0:1', giay=15), f'Android gom: {gom}; ' + str([t for t, _ in ui() if t])); return f'Android gom: {gom}' if gom else 'không bị gom'
@thu('Nhắc việc khi app đóng, bấm 10 phút nữa')
def _():
    nha(); L('nhac'); dung(coTB('Tới giờ: Gửi báo giá')); sh('cmd statusbar expand-notifications'); time.sleep(1.5); anh('nhac-viec'); m = moc()
    if tim('10 phút nữa', '10 PHÚT NỮA') is None and tim('Expand') is not None: cham(*giua(tim('Expand'))); time.sleep(1.5)
    if tim('10 phút nữa', '10 PHÚT NỮA') is None: x, y = giua(tim('Tới giờ: Gửi báo giá')); sh(f'input swipe {x} {y} {x} {y + 500} 300')
    bam('10 phút nữa', '10 PHÚT NỮA'); r = doi(lambda: [x for x in nhat(m)['l'] if x['k'] == 'nv/hoan'], 6); dung(r); dung(r[0]['id'] == 77 and 500_000 < r[0]['at'] - r[0]['luc'] < 700_000, r); dung(doi(lambda: 'Tới giờ: Gửi báo giá' not in thongBao(), 6)); sh('cmd statusbar collapse')
@thu('Vuốt app khỏi danh sách gần đây, vẫn đổ chuông')
def _():
    mo(); time.sleep(3); w, h = coMan(); con = lambda: re.search(r'MainActivity t(\d+)', sh(f'dumpsys activity activities | grep -i "Hist.*{GOI}"')); cach = 'vuốt tay'; r = ''
    for lan in range(2):
        nha(); time.sleep(2); sh('input keyevent 187'); time.sleep(5); anh('truoc-khi-vuot'); sh(f'input swipe {w // 2} {int(h * .55)} {w // 2} {int(h * .05)} {200 + 200 * lan}'); time.sleep(1)
        if doi(lambda: not con(), 12): break
    if con():  # vuốt không ăn thì làm như người dùng hay làm: kéo tới cuối danh sách, bấm Clear all
        nha(); time.sleep(2); sh('input keyevent 187'); time.sleep(5)
        for _ in range(5):
            n = tim('Clear all', 'CLEAR ALL')
            if n is not None: time.sleep(1.5); bam('Clear all', 'CLEAR ALL'); cach = 'bấm Clear all'; doi(lambda: not con(), 12); break
            sh(f'input swipe {int(w * .2)} {h // 2} {int(w * .85)} {h // 2} 300'); time.sleep(2.5)
        anh('bo-het')
    if con(): cach = 'bỏ bằng lệnh'; r = sh(f'am stack remove {con()[1]}'); time.sleep(3)
    nha(); dung(not con(), f'chưa bỏ được app: {r[:300]}'); dung(tt()['nen'] == 1); L('goitoi'); dung(coTB('Đang gọi Zalo tới')); donCuoc(); return cach
@thu('Máy ngủ sâu (Doze), vẫn đổ chuông')
def _():
    sh('input keyevent 223'); sh('dumpsys battery unplug'); r = sh('dumpsys deviceidle force-idle'); time.sleep(15); s = sh('dumpsys deviceidle get deep'); L('goitoi'); v = doi(lambda: 'GoiActivity' in tren() and 'Awake' in sh('dumpsys power | grep mWakefulness='), 10); sh('dumpsys deviceidle unforce'); sh('dumpsys battery reset'); dung('IDLE' in s, r + s); dung(v, tren()); donCuoc(); return s.strip()
@thu('Không có máy chủ: báo và tự vào lại')
def _():
    moKhoa()
    for kieu in ('', '502'):
        sh(f'am force-stop {GOI}'); L('tatmay', kieu=kieu); mo(); dung(co('Chưa nối được máy chủ', giay=20), kieu); anh('mat-noi' + kieu); L('momay'); dung(co('Trang thử', giay=20), 'không tự vào lại')
    dung(doi(lambda: tt()['nen'] == 1, 20), 'đường chờ nền không bật lại')
@thu('Đang gõ địa chỉ máy chủ thì trang cũ nạp hỏng: chữ đang gõ còn nguyên')
def _():
    sh(f'am force-stop {GOI}'); L('tatmay', kieu='treo'); mo(); time.sleep(3); sh(f'am start -a vn.motmoi.app.DIA -n {GOI}/.MainActivity'); n = doi(lambda: next((n for _, n in ui() if n.get('class') == 'android.widget.EditText'), None), 10); dung(n, 'không ra ô địa chỉ'); cham(*giua(n)); doi(lambda: 'mInputShown=true' in sh('dumpsys input_method'), 10); time.sleep(1); sh('input keyevent 123'); sh("input text '9'"); L('momay'); time.sleep(9); anBP(); r = tim('.*80809'); dung(r is not None, [t for t, _ in ui() if t]); bam('Thôi'); dung(co('Trang thử', giay=15))
@thu('Nút lùi: đóng hộp thoại trước, rồi lùi trang, rồi mới cất app')
def _():
    bam('Sang chỗ a'); time.sleep(1); L('js', js="(()=>{const d=document.createElement('dialog');d.innerHTML='<p>Hộp thử</p>';document.body.append(d);d.showModal()})()"); mo_ = lambda: jsv("[!!document.querySelector('dialog[open]'),location.hash].join()"); dung(doi(lambda: mo_() == 'true,#a', 8), mo_()); sh('input keyevent 4'); dung(doi(lambda: mo_() == 'false,#a', 6), f'hộp thoại không đóng, hoặc trang bị lùi: {mo_()}'); sh('input keyevent 4'); dung(doi(lambda: tim('#a') is None and tim('Trang thử') is not None, 6), 'trang không lùi'); sh('input keyevent 4'); dung(doi(lambda: GOI not in tren(), 6), 'app không cất'); mo(); dung(co('Trang thử'))
@thu('Trang nạp dở thành trắng trơn thì tự tải lại')
def _():
    sh(f'am force-stop {GOI}'); mo(); dung(co('Trang thử', giay=20)); m = moc(); L('js', js="document.body.innerHTML='<div id=app hidden></div>',1"); dung(doi(lambda: any(x['k'] == 'nghe' and not x['nen'] for x in nhat(m)['l']), 40), 'không tải lại'); dung(co('Trang thử', giay=10))
@thu('Tắt thông báo của app: đang mở app mà có người gọi vẫn kêu')
def _():
    if SDK < 33: return 'bỏ qua, chỉ thử từ Android 13'
    sh(f'pm revoke {GOI} android.permission.POST_NOTIFICATIONS'); time.sleep(1); mo(); dung(co('Trang thử', giay=20)); dung(doi(lambda: tt()['nen'] == 1, 20)); t = gio(); L('goitoi'); time.sleep(9); x = Tieng.doc(8); to = max(Tieng.to(x[i:i + 8000]) for i in range(0, len(x) - 7999, 8000)); L('het', ly='Cuộc gọi nhỡ'); time.sleep(4); sau = Tieng.to(Tieng.doc(2)); sh(f'pm grant {GOI} android.permission.POST_NOTIFICATIONS'); r = loa(to, 50, 'chuông', t); dung(sau < 20, f'hết cuộc gọi vẫn kêu: {sau:.0f}'); return r
@thu('Nền tối, chữ to')
def _():
    sh('cmd uimode night yes'); sh('settings put system font_scale 1.5'); time.sleep(3); anh('toi-trang'); sh(f'am start -n {GOI}/.QuyenActivity'); time.sleep(3); anh('toi-quyen'); sh('input keyevent 4'); L('goitoi'); time.sleep(2); sh('cmd statusbar expand-notifications'); time.sleep(1.5); anh('toi-goi-toi'); n = tim('Nguyễn Thử Máy'); dung(n is not None); cham(*giua(n)); time.sleep(2.5); anh('toi-man-goi'); nutGoi('Nghe'); time.sleep(4); anh('toi-dang-noi'); sh('am start -a vn.motmoi.app.DIA -n vn.motmoi.app/.MainActivity'); time.sleep(3); anh('toi-dia-chi'); donCuoc(); sh('settings put system font_scale 1.0'); sh('cmd uimode night no')
@thu('Hết phiên đăng nhập thì báo')
def _():
    nha(); time.sleep(1); L('dangxuat'); dung(coTB('Một mối cần đăng nhập lại', giay=20)); dung(doi(lambda: not dichVu('CanhService'), 6)); mo(); dung(co('Đăng nhập thử|Thôi', giay=10))
    if tim('Thôi') is not None: bam('Thôi')
    if not co('Đăng nhập thử', giay=8): sh(f'am force-stop {GOI}'); mo()
    bam('Đăng nhập thử'); dung(doi(lambda: tt()['nen'] == 1, 12), 'đăng nhập lại mà không chờ cuộc gọi'); dung(doi(lambda: 'Một mối cần đăng nhập lại' not in thongBao(), 6))
@thu('Khởi động lại máy, chưa mở app vẫn đổ chuông')
def _():
    log(); L('tatmay'); adb('reboot'); time.sleep(10); L('momay'); adb('wait-for-device', het=180); dung(doi(lambda: sh('getprop sys.boot_completed').strip() == '1', 180, 3)); t = time.time(); dung(doi(lambda: tt()['nen'] == 1, 240, 2), 'không tự bật chờ cuộc gọi'); t = time.time() - t; time.sleep(3); L('goitoi'); dung(coTB('Đang gọi Zalo tới'), 'không đổ chuông'); time.sleep(1.5); anh('sau-khoi-dong'); donCuoc(); return f'{t:.0f} giây sau khi máy lên'

# ---------- từ bản 1.0.3: bong bóng chat, tự cập nhật, chia sẻ từ bảng của máy, phóng to thư, nhấn giữ ----------
def cuaSo(ten):
    """Các cửa sổ nổi của app có tên này: khung chữ nhật và có đang thấy không"""
    kq = []
    for k in re.split(r'\n\s+Window #\d+ ', sh('dumpsys window windows'))[1:]:
        if f'Một mối: {ten}}}' in k.split('\n')[0]: f = re.search(r'(?:mFrame|\bframe)=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]', k); kq.append((*map(int, f.groups()), 'isOnScreen=true' in k) if f else (0, 0, 0, 0, None))
    return kq
def dau(): l = cuaSo('bong bóng'); return l[0] if l else None
def dauYen(giay=8): return doi(lambda: (lambda d: d and d[2] > d[0] and d)(dau()), giay)  # cửa sổ vừa dựng thì khung còn là 0
def sach():
    """Bài trước hỏng giữa chừng thì khung chat còn mở hay quyền nổi còn bị khoá: trả lại như cũ, để bài sau không hỏng lây"""
    if 'deny' in sh(f'appops get {GOI} SYSTEM_ALERT_WINDOW'): sh(f'appops set {GOI} SYSTEM_ALERT_WINDOW allow'); time.sleep(1)
    for _ in range(4):
        if 'BongActivity' not in tren(): return
        sh('input keyevent 4'); time.sleep(1)
def tamDau(): d = dauYen(); dung(d, 'không có bong bóng'); return (d[0] + d[2]) // 2, (d[1] + d[3]) // 2
def riengApp(ten): return sh(f'su 0 cat /data/data/{GOI}/shared_prefs/{ten}.xml')
def dsBong(): m = re.search(r'<string name="ds">(.*?)</string>', riengApp('bong'), re.S); return [x['conv'] for x in json.loads(m[1].replace('&quot;', '"').replace('&amp;', '&'))] if m else []
def ghi(f):
    """App nhớ gì thì ghi ra đĩa sau đó một chút, máy ảo đang bận đĩa thì lâu hơn. Lâu quá 1 giây thì in ra máy đang bận gì."""
    t = time.time(); r = doi(f, 20, .15); t = time.time() - t
    if t > 1: print(f'   ghi đĩa mất {t:.1f} giây', re.sub(r'\s+', ' ', sh('su 0 cat /proc/pressure/io /proc/loadavg')), '\n'.join(sh('top -b -n 1 -m 6').split('\n')[-7:]), flush=True)
    return r
def dungDs(*c): dung(ghi(lambda: dsBong() == list(c)), f'nhớ {dsBong()}, phải là {c}')
def bamTrang(ten):
    """Bấm nút của trang thử trong khung bong bóng. Android 16 có lúc trả danh sách nút cũ dù trên hình đã có đủ, khi đó bấm qua trang."""
    if co(ten, giay=8): return bam(ten)
    r = jsv(f"(b=>b?(setTimeout(()=>b.click(),50),'co'):'khong')([...document.querySelectorAll('button')].find(b=>b.textContent==='{ten}'))", 'bong'); dung(r == 'co', f'trang không có nút {ten}: {r}')
def coBong(cuoc, giay=25):
    """Trang thử trong khung đang hiện đúng cuộc này. Android 16 có lúc không trả chữ của trang dù trên hình đã có đủ, khi đó hỏi thẳng trang."""
    het = time.time() + giay
    while time.time() < het:
        if tim(f'Bong bóng {cuoc}'): return True
        try:
            if time.time() > het - giay + 6 and re.fullmatch(cuoc, str(jsv("document.visibilityState==='visible'?(document.querySelector('h1')||{}).textContent.replace('Bong bóng ',''):''", 'bong'))): return True
        except Exception: pass
        time.sleep(.5)
    return False
def ro(duoi=.045):
    """Hàng nút của máy ở đáy màn hình có nhìn ra không: chênh sáng tối lớn nhất, 0 tới 255"""
    b = adb('exec-out', 'screencap', nhi=True); w, h = struct.unpack('<II', b[:8]); b = b[len(b) - w * h * 4:]; o = [(b[i] * 3 + b[i + 1] * 6 + b[i + 2]) // 10 for y in range(int(h * (1 - duoi)), h, 2) for i in range(y * w * 4 + w // 10 * 4, (y * w + w * 9 // 10) * 4, 8)]; return max(o) - min(o)
def vetApp(t): return re.findall(r'I/MotMoi\s*\(\s*\d+\): (.*?)\r?$', sh(f"logcat -d -v time -t '{t}' -s MotMoi:I"), re.M)
def moBong(cuoc):
    tamDau(); time.sleep(.6); x, y = tamDau(); t = gio(); cham(x, y)  # cửa sổ vừa dựng có khung rồi mà hình chưa hiện thì cú chạm rơi xuống app nằm dưới
    if not doi(lambda: 'BongActivity' in tren(), 5) and 'chạm bong bóng' not in vetApp(t): print('   cú chạm không tới app vì máy ảo chưa kịp hiện bong bóng, chạm lại', flush=True); cham(*tamDau())
    if not doi(lambda: 'BongActivity' in tren(), 10): anh('khong-mo-duoc'); dung(False, f"chạm {x},{y} mà khung không mở; bong bóng {dau()}; " + tren() + sh("logcat -d -t 400 -s ActivityTaskManager MotMoi | grep -i 'motmoi' | tail -6"))
    dung(coBong(cuoc), [t for t, _ in ui() if t][:20])
def ngon(viec, x, y): sh(f'input motionevent {viec} {int(x)} {int(y)}')
def soBong(c):
    """Số chưa đọc đang ghi trên bong bóng của cuộc này"""
    m = re.search(r'<string name="ds">(.*?)</string>', riengApp('bong'), re.S); return next((x.get('n') for x in json.loads(m[1].replace('&quot;', '"').replace('&amp;', '&')) if x['conv'] == c), None) if m else None
def noiLaiNen(): L('tatmay'); time.sleep(3); L('momay'); dung(doi(lambda: tt()['nen'] == 1, 60), 'đường nền không nối lại')
@thu('Bong bóng: đang ở app khác mà có tin thì nổi ảnh người nhắn và câu xem trước')
def _():
    moKhoa(); mo(); dung(co('Trang thử', giay=25)); dung(doi(lambda: tt()['bong'] == ['1'], 20), tt()['bong']); nha(); time.sleep(2); L('bong', conv='z2:0:1', anh='x1', n=2); d = dauYen(); dung(d, 'không nổi'); time.sleep(1.2); anh('bong-noi'); dung(cuaSo('câu xem trước'), 'không có câu xem trước'); w, h = coMan()
    dung(w * .75 < d[0] < w and w - 5 <= d[2] <= w * 1.03 and h * .2 < d[1] < h * .4, f'chỗ nằm lạ {d}'); time.sleep(6); dung(not cuaSo('câu xem trước'), 'câu xem trước không tự mất'); anh('bong-yen'); dung(GOI not in tren(), tren()); return str(d)
@thu('Bong bóng: đang mở Một mối thì cất đi, tin mới lúc đó cũng không nổi')
def _(): mo(); dung(co('Trang thử')); time.sleep(1); dung(not dau(), 'mở app rồi mà bong bóng còn nằm trên'); L('bong', conv='z1:0:9', ten='Không được nổi'); time.sleep(2); dung(not dau(), 'đang mở app mà vẫn nổi'); nha(); time.sleep(2); dung(dau(), 'rời app mà bong bóng cũ không hiện lại'); dung(dsBong() == ['z2:0:1'], dsBong())
@thu('Bong bóng: vừa bấm ra màn hình chính, app chưa kịp cất mà có tin thì vẫn nổi')
def _():
    L('bongdoc', ds='z2:0:1'); mo(); dung(co('Trang thử')); time.sleep(1); dung(dsBong() == [], dsBong()); kq = []
    for tre in (0, .15, .4, .8): L('bongdoc', ds='z1:0:6'); mo(); time.sleep(2.5); nha(); time.sleep(tre); L('bong', conv='z1:0:6', ten='Anh Tư Thử', anh='x2'); kq.append(bool(doi(dau, 14)))
    L('bongdoc', ds='z1:0:6'); time.sleep(1); dung(not dau()); L('bong', conv='z2:0:1', anh='x1', n=2); dung(doi(dau, 8)); dung(all(kq), kq)
@thu('Bong bóng: bấm vào thì khung chat mở ngay trên app đang dùng, đúng cuộc')
def _(): t = time.time(); moBong('z2:0:1'); t = time.time() - t; time.sleep(1.5); anh('bong-khung'); r = ro(); dung(r > 90, f'hàng nút của máy chìm vào nền, chênh {r}'); dung(not dau(), 'bong bóng nằm chồng lên khung chat'); dung(tt()['trangBong'] == 1, tt()); dung(tim('Nguyễn Thử Máy') is not None, 'hàng ảnh không có người này'); return f'{t:.0f} giây, màn hình cao {jsv("innerHeight", "bong")}'
@thu('Bong bóng: gõ được ngay, khung chat co lại trên bàn phím')
def _():
    a = int(jsv('innerHeight', 'bong')); n = oGo(); cham(*giua(n)); dung(doi(lambda: 'mInputShown=true' in sh('dumpsys input_method'), 10), 'không ra bàn phím'); time.sleep(1); sh("input text 'xin%schao'"); time.sleep(1); b = int(jsv('innerHeight', 'bong')); v = jsv("document.getElementById('chu').value", 'bong'); anh('bong-ban-phim'); anBP(); dung(v == 'xin chao', v); dung(b < a * .85, f'{a} rồi {b}'); dung('BongActivity' in tren(), tren()); return f'cao {a} còn {b}'
@thu('Bong bóng: nút lùi đóng hộp trong trang trước, lần nữa mới thu về bong bóng')
def _():
    hop = lambda: jsv("String(!!document.querySelector('dialog[open]'))", 'bong'); bam('Trong hộp'); dung(doi(lambda: hop() == 'true', 8), 'không mở được hộp'); anh('bong-hop'); sh('input keyevent 4'); time.sleep(1.5); dung('BongActivity' in tren() and hop() == 'false', f'lùi một lần mà thu luôn khung chat, hộp mở: {hop()}'); sh('input keyevent 4'); dung(doi(lambda: 'BongActivity' not in tren() and GOI not in tren(), 8), tren()); dung(doi(dau, 6), 'thu về rồi mà không thấy bong bóng'); anh('bong-thu-ve')
@thu('Bong bóng: nhiều người nhắn thì chồng lên nhau, bấm ảnh trên hàng để đổi cuộc')
def _():
    L('bong', conv='z1:0:5', ten='Chị Lan Thử', n=12, anh='x2'); time.sleep(.5); L('bong', conv='z1:1:7', ten='Nhóm dự án thử', ai='Chị Lan Thử', chu='Mai họp lúc 8 giờ, mọi người xem trước bảng khối lượng', anh='x1,x2,x3', n=120); time.sleep(1.5); anh('bong-chong'); dung(dsBong() == ['z1:1:7', 'z1:0:5', 'z2:0:1'], dsBong())
    moBong('z1:1:7'); time.sleep(1.5); anh('bong-ba-cuoc'); bam('Nguyễn Thử Máy'); dung(coBong('z2:0:1')); time.sleep(1); anh('bong-doi-cuoc'); dung(tt()['trangBong'] == 1, 'đổi cuộc mà tải lại trang'); bam('Nguyễn Thử Máy'); dung(doi(lambda: 'BongActivity' not in tren(), 8), 'bấm lại ảnh đang mở mà không thu về'); dung(doi(dau, 6), 'không thấy bong bóng')
@thu('Bong bóng: đọc ở máy khác thì cái chưa mở tự mất, cái đã mở ở lại')
def _(): L('bongdoc', ds='z1:0:5,z2:0:1'); time.sleep(1.5); dung(sorted(dsBong()) == ['z1:1:7', 'z2:0:1'], dsBong()); dung(dau())
@thu('Bong bóng: hất sang trái thì dính cạnh trái')
def _(): w, h = coMan(); x, y = tamDau(); sh(f'input swipe {x} {y} {int(w * .25)} {int(h * .6)} 450'); time.sleep(1.5); d = dau(); anh('bong-trai'); dung(-w * .03 <= d[0] <= 5 and h * .5 < d[1] < h * .7, d); L('bong', conv='z1:1:7', ten='Nhóm dự án thử', ai='Chị Lan Thử', chu='Câu này phải nằm bên phải bong bóng', anh='x1,x2,x3', n=3); time.sleep(1.5); anh('bong-trai-xem-truoc'); c = cuaSo('câu xem trước'); dung(c and c[0][0] >= d[2] - 40, f'{c} {d}'); return str(d)
@thu('Bong bóng: xoay ngang màn hình, đang mở khung chat mà xoay thì khung vừa lại')
def _():
    # Màn hình chính của máy ảo không chịu xoay, trang Cài đặt của Android thì tự giấu mọi bong bóng của app khác: mở app giả
    coGia(); sh(f'am start -n {APG}/.Nhan'); time.sleep(2); sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); rong = lambda: int(jsv('innerWidth', 'bong') or 0)
    try:
        time.sleep(4); d = dauYen(); anh('bong-ngang'); w, h = sorted(coMan(), reverse=True); dung(d and d[4] and d[1] >= 0 and d[3] <= h and d[2] < w * .3, f'{d} trong {w}x{h}'); cham((d[0] + d[2]) // 2, (d[1] + d[3]) // 2); dung(doi(lambda: 'BongActivity' in tren(), 10), tren()); dung(coBong(r'z\d.*')); time.sleep(1.5); anh('bong-ngang-khung'); a = rong(); sh('settings put system user_rotation 0'); time.sleep(4); anh('bong-xoay-ve'); b = rong(); that = coMan()[0] / (int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160); dung(abs(b - that) < 12, f'xoay về dọc mà khung rộng {b}, màn hình rộng {that:.0f}'); sh('input keyevent 4'); time.sleep(1.5)
    finally: sh('settings put system user_rotation 0'); time.sleep(3)
    sh(f'am force-stop {APG}'); nha(); time.sleep(1.5); d = dauYen(); w, h = coMan(); dung(d and d[3] <= h and d[0] < 10, d); return f'ngang {a}, dọc {b}'
@thu('Bong bóng: kéo xuống dấu X thì bỏ')
def _():
    w, h = coMan(); x, y = tamDau(); ngon('DOWN', x, y); ngon('MOVE', x + 60, y + 60); ngon('MOVE', w * .4, h * .7); time.sleep(.6); anh('bong-keo'); k = cuaSo('chỗ bỏ'); dung(k and k[0][4] is not False, f'không hiện dấu X {k}'); xx = (k[0][0] + k[0][2]) // 2; yy = k[0][1] + int((k[0][2] - k[0][0]) * .32); ngon('MOVE', xx, yy); time.sleep(.6); anh('bong-vao-x'); d = dau(); ngon('UP', xx, yy); time.sleep(1.2); dung(not dau(), f'thả vào dấu X mà còn: X {k}, bong bóng {d}'); dung(dsBong() == [], dsBong()); anh('bong-da-bo')
@thu('Bong bóng: thu khung rồi mở người khác thì người kia vẫn còn chưa đọc, cuộc bị giấu hay xoá thì mất hẳn')
def _():
    L('bong', conv='z2:0:1', n=2, anh='x1'); time.sleep(.5); moBong('z2:0:1'); sh('input keyevent 4'); dung(doi(dau, 8), 'thu về mà không thấy bong bóng'); L('bong', conv='z2:0:1', n=3, anh='x1'); time.sleep(.6); L('bong', conv='z1:0:5', ten='Chị Lan Thử', n=4, anh='x2'); time.sleep(1); moBong('z1:0:5'); time.sleep(1.5); a = soBong('z2:0:1'); dung(a == 3, f'mở người khác mà tin chưa đọc của người kia còn {a}'); dung(soBong('z1:0:5') == 0, 'mở ra xem rồi mà số chưa đọc còn')
    L('bongdoc', bo='z1:0:5', ds=''); dung(coBong('z2:0:1', 15), 'cuộc đang mở bị giấu mà khung không chuyển sang người còn lại'); dung(dsBong() == ['z2:0:1'], dsBong()); L('bongdoc', bo='z2:0:1', ds=''); dung(doi(lambda: 'BongActivity' not in tren(), 8), 'hết cuộc mà khung còn mở'); time.sleep(1); dung(not dau() and dsBong() == [], dsBong())
@thu('Bong bóng: app đặt tự khoá thì không nổi, không mất tin, mở khoá xong thì hiện lại')
def _():
    L('bongkhoa', bat=1); L('bong', conv='z2:0:1', chu='Chữ không được lộ'); time.sleep(2); dung(not dau(), 'đang khoá mà vẫn nổi'); dung('Chữ không được lộ' not in thongBao()); L('bonglo', lo=json.dumps([dict(conv='z2:0:1', chu='Tin tới lúc khoá', n='1', anh='x1')])); m = moc(); noiLaiNen(); q = doi(lambda: [x['q'] for x in nhat(m)['l'] if x['k'] == 'hoi bong'], 15); time.sleep(1); dung(q and not dau(), q); t0 = re.search(r'tu=(\d+)', q[-1])[1]; L('bongkhoa', bat=0); m = moc(); noiLaiNen(); dung(doi(dau, 20), 'mở khoá rồi mà tin tới lúc khoá không nổi'); q = [x['q'] for x in nhat(m)['l'] if x['k'] == 'hoi bong']; dung(re.search(r'tu=(\d+)', q[0])[1] == t0, f'lúc khoá mà đã coi là nhận đủ: {t0} rồi {q}'); L('bonglo'); L('bongdoc', ds='z2:0:1'); time.sleep(1.5); dung(not dau(), dsBong())
@thu('Bong bóng: mở app lúc đang khoá rồi ra thì chưa coi là đã xem; mở khoá xong thì hiện lại; câu báo chung mất đúng lúc')
def _():
    chung = lambda: 'Có tin mới. Mở khoá để xem.' in thongBao(); hoi = lambda m: [re.search(r'tu=(\d+)', x['q'])[1] for x in nhat(m)['l'] if x['k'] == 'hoi bong']
    sh(f'am start -n {GOI}/.BongCaiActivity'); dung(co('Chỉ chat riêng')); bam('Thông báo có tiếng'); time.sleep(1); dung(doi(lambda: tt()['bong'] == ['1'], 20), tt()['bong']); nha(); time.sleep(1.5); m = moc(); noiLaiNen(); t0 = doi(lambda: hoi(m), 15)[-1]; time.sleep(1.5)
    try:
        L('bongkhoa', bat=1); L('bong', conv='z2:0:1'); dung(doi(chung, 8), 'không báo có tin'); m = moc(); mo(); time.sleep(2); nha(); q = doi(lambda: hoi(m), 12); dung(q, 'ra khỏi app mà không hỏi lại'); time.sleep(1); dung(chung(), 'vẫn đang khoá mà câu báo đã mất')
        m = moc(); L('bongkhoa', bat=1, con=0); L('bongdoc', ds='z2:0:1'); dung(doi(lambda: not chung(), 10), 'đọc hết ở máy khác mà câu báo còn'); q += hoi(m)
        L('bongkhoa', bat=1); L('bong', conv='z2:0:1'); dung(doi(chung, 8)); L('bonglo', lo=json.dumps([dict(conv='z2:0:1', chu='Tin tới lúc khoá', n='1', anh='x1')])); L('bongkhoa', bat=0); m = moc(); L('bong', conv='z1:0:5', ten='Chị Lan Thử', anh='x2'); dung(doi(lambda: sorted(dsBong()) == ['z1:0:5', 'z2:0:1'], 10), f'vừa mở khoá, có tin người khác thì tin lúc khoá phải theo ra: {dsBong()}'); q += hoi(m); dung(len(set(q)) == 1, f'lúc khoá mà mốc giờ đã chạy: {t0} {q}'); dung(not chung(), 'đã hiện từng người mà câu báo chung còn')
    finally: L('bongkhoa', bat=0); L('bonglo'); L('bongdoc', ds='z2:0:1,z1:0:5'); sh(f'am start -n {GOI}/.BongCaiActivity'); co('Chỉ chat riêng'); bam('Thông báo có tiếng'); time.sleep(1); nha()
    time.sleep(1); dung(not dau(), dsBong())
@thu('Bong bóng: mất mạng, mở app ra không thấy gì rồi cất đi, có mạng lại thì tin lúc đó vẫn nổi')
def _():
    m = moc(); noiLaiNen(); t0 = doi(lambda: [x['q'] for x in nhat(m)['l'] if x['k'] == 'hoi bong'], 15); time.sleep(1.5); L('tatmay'); time.sleep(4); a = int(time.time() * 1000); mo(); time.sleep(3); nha(); time.sleep(2); L('bonglo', lo=json.dumps([dict(conv='z2:0:3', ten='Anh Ba Thử', chu='Tin gửi lúc mất mạng', n='1', anh='x3')])); m = moc(); L('momay'); r = doi(dau, 60); L('bonglo'); q = [re.search(r'tu=(\d+)', x['q'])[1] for x in nhat(m)['l'] if x['k'] == 'hoi bong']; L('bongdoc', ds='z2:0:3'); time.sleep(1); dung(r, 'không nổi'); dung(q and int(q[0]) < a, f'chưa thấy gì mà mốc giờ đã dời: {q}, mất mạng lúc {a}')
@thu('Bong bóng: khung chat gặp máy chủ hỏng thì tự vào lại')
def _():
    L('bong', conv='z2:0:1', n=7, anh='x1'); time.sleep(1); L('tatmay', kieu='502'); cham(*tamDau()); dung(doi(lambda: 'BongActivity' in tren(), 10), tren()); time.sleep(5); anh('bong-may-hong'); a = soBong('z2:0:1'); L('momay'); dung(coBong('z2:0:1', 45), [t for t, _ in ui() if t][:20]); dung(a == 7, f'chưa thấy tin nào mà số chưa đọc đã thành {a}'); dung(doi(lambda: soBong('z2:0:1') == 0, 8), 'đã thấy tin rồi mà số chưa đọc còn'); anh('bong-may-lai'); bamTrang('Đóng cuộc này'); dung(doi(lambda: 'BongActivity' not in tren(), 8), tren()); time.sleep(1); dung(not dau())
@thu('Bong bóng: mất mạng rồi nối lại thì hỏi bù tin đã lỡ')
def _(): m = moc(); L('bonglo', lo=json.dumps([dict(conv='z2:0:3', ten='Anh Ba Thử', chu='Tin gửi lúc mất mạng', n='3', anh='x3')])); noiLaiNen(); dung(doi(dau, 20), [x for x in nhat(m)['l'] if x['k'] == 'hoi bong']); time.sleep(1); anh('bong-hoi-bu'); L('bonglo'); q = [x['q'] for x in nhat(m)['l'] if x['k'] == 'hoi bong']; dung(q and re.search(r'tu=1\d{12}&', q[-1]), q); return q[-1]
@thu('Bong bóng: Android tắt app cho nhẹ máy, chạy nền lại thì bong bóng còn nguyên')
def _(): p = sh(f'pidof {GOI}').strip(); sh(f'su 0 kill -9 {p}'); time.sleep(1); dung(doi(lambda: sh(f'pidof {GOI}').strip() not in ('', p), 60, 1), 'app không tự chạy lại'); dung(doi(dau, 25), 'mất bong bóng'); dung(dsBong() == ['z2:0:3'], dsBong()); dung(doi(lambda: tt()['bong'] == ['1'], 30), tt())
@thu('Bong bóng: khoá màn hình thì không lộ ra ngoài')
def _():
    sh('locksettings set-pin 1234'); sh('input keyevent 223'); time.sleep(2); sh('input keyevent 224'); time.sleep(2.5); d = dau(); anh('bong-khoa-may'); k = dangKhoa(); L('bong', conv='z2:0:3', ten='Anh Ba Thử', chu='Câu này không được hiện khi khoá máy', n=4, anh='x3'); time.sleep(1.5); anh('bong-khoa-may-tin-moi'); c = cuaSo('câu xem trước'); moKhoa(); nha(); dung(k, 'máy chưa khoá'); dung(not d or not d[4], f'thấy bong bóng ngoài màn hình khoá {d}'); dung(not c or not c[0][4], f'thấy tin ngoài màn hình khoá {c}')
@thu('Bong bóng: đang mở khung chat mà có người gọi thì vẫn đổ chuông')
def _(): moBong('z2:0:3'); donCuoc(); L('goitoi'); dung(coTB('Đang gọi Zalo tới')); time.sleep(1.5); anh('bong-co-goi'); L('het', ly='Đã nghe trên máy khác'); time.sleep(2); dung('BongActivity' in tren(), tren())
@thu('Bong bóng: mở trong app, ra trang khác của app, đóng cuộc')
def _():
    co('Mở trong app Một mối'); bam('Mở trong app Một mối'); dung(doi(lambda: 'MainActivity' in tren(), 10), tren()); dung(co('Trang thử', giay=25)); dung(doi(lambda: jsv('decodeURIComponent(location.hash)') == '#tin-z2:0:3', 10), jsv('location.hash')); dung(not dau(), 'đang mở app mà còn bong bóng'); nha(); time.sleep(1.5); moBong('z2:0:3'); bamTrang('Ra lịch việc'); dung(doi(lambda: 'MainActivity' in tren(), 10), tren()); dung(doi(lambda: jsv('location.hash') == '#cd', 8), jsv('location.hash')); nha(); time.sleep(1.5)
    moBong('z2:0:3'); x, y = giua(tim('Anh Ba Thử')); sh(f'input swipe {x} {y} {x} {y} 900'); dung(co('Đóng bong bóng này')); anh('bong-menu'); bam('Cài đặt bong bóng'); dung(co('Chỉ chat riêng')); time.sleep(1); anh('bong-cai-dat'); bam('Xong'); dung(coBong('z2:0:3')); bamTrang('Đóng cuộc này'); dung(doi(lambda: 'BongActivity' not in tren(), 8), tren()); time.sleep(1); dung(not dau() and dsBong() == [], dsBong())
def moTay(conv, ten, anh_='x2', n=0): jsv("gui({v:'bongMo',d:%s}),1" % json.dumps(dict(conv=conv, ten=ten, ai='', chu='', anh=anh_, n=n, ts=int(time.time() * 1000), nhom=False)))
@thu('Bong bóng: tự mở từ trong app dù không có tin mới, đọc ở máy khác vẫn ở lại')
def _():
    dung(dsBong() == [], dsBong()); mo(); dung(co('Trang thử', giay=25)); moTay('z2:0:8', 'Chị Mai Thử'); dung(doi(lambda: 'MainActivity' not in tren(), 8), 'app không thu lại'); d = dauYen(); dung(d, 'không nổi'); dung(doi(lambda: cuaSo('câu xem trước'), 4), 'không có câu chỉ cách dùng'); time.sleep(1); anh('tu-mo'); dung(dsBong() == ['z2:0:8'] and soBong('z2:0:8') == 0, dsBong())
    L('bongdoc', ds='z2:0:8'); time.sleep(1.5); dung(dau() and dsBong() == ['z2:0:8'], 'đọc ở máy khác mà mất'); time.sleep(4); moBong('z2:0:8'); time.sleep(1); anh('tu-mo-khung'); sh('input keyevent 4'); dung(doi(dau, 8), 'thu về mà không thấy bong bóng')
    mo(); dung(co('Trang thử', giay=25)); dung(not dau()); moTay('z1:0:9', 'Anh Tư Thử', 'x1', 4); dung(doi(lambda: dau() and dsBong() == ['z1:0:9', 'z2:0:8'], 10), dsBong()); dung(soBong('z1:0:9') == 4, soBong('z1:0:9')); mo(); dung(co('Trang thử', giay=25)); moTay('z2:0:8', 'Chị Mai Thử'); dung(doi(lambda: dau() and dsBong() == ['z2:0:8', 'z1:0:9'], 10), f'mở lại cuộc cũ thì phải lên đầu, không thêm cái thứ ba: {dsBong()}')
    L('bong', conv='z2:0:8', ten='Chị Mai Thử', chu='Trả lời đây', n=1, anh='x2'); dung(doi(lambda: soBong('z2:0:8') == 1, 8), 'tin mới tới mà số không lên'); L('bongdoc', ds='', bo='z2:0:8,z1:0:9'); dung(doi(lambda: not dau() and dsBong() == [], 8), dsBong())
@thu('Bong bóng: tự mở lúc máy chưa cho phép thì dẫn tới chỗ cho phép, cho xong là mở luôn')
def _():
    sh(f'appops set {GOI} SYSTEM_ALERT_WINDOW deny'); mo(); dung(co('Trang thử', giay=25)); moTay('z2:0:8', 'Chị Mai Thử'); dung(co('Cho phép xong, quay lại đây.*'), tren()); time.sleep(1); anh('tu-mo-chua-cho'); sh('input keyevent 4'); a = doi(lambda: 'MainActivity' in tren(), 8); time.sleep(1.5); b = dsBong(); anh('tu-mo-khong-cho')
    moTay('z2:0:8', 'Chị Mai Thử'); dung(co('Cho phép xong, quay lại đây.*'), tren()); bam('Cho phép hiện trên app khác'); time.sleep(2.5); c = tren(); sh(f'appops set {GOI} SYSTEM_ALERT_WINDOW allow'); time.sleep(1); sh('input keyevent 4'); r = doi(dau, 12); time.sleep(1); anh('tu-mo-vua-cho'); dung(a and b == [], f'chưa cho phép mà lạ: {a} {b}'); dung('ettings' in c, c); dung(r and dsBong() == ['z2:0:8'], f'cho phép rồi mà không tự mở: {tren()} {dsBong()}')
    dung(doi(lambda: tt()['bong'] == ['1'], 20), tt()['bong']); sh(f'am start -n {GOI}/.BongCaiActivity'); dung(co('Chỉ chat riêng')); bam('Bong bóng chat', thu=1); time.sleep(1); dung(dsBong() == []); mo(); time.sleep(1)
    if 'BongCaiActivity' in tren(): bam('Xong')
    dung(co('Trang thử', giay=25)); moTay('z2:0:8', 'Chị Mai Thử'); dung(co('Bong bóng chat đang tắt.*')); bam('Bong bóng chat', thu=1); dung(doi(dau, 12), f'bật lại rồi mà không tự mở: {tren()}'); L('bongdoc', ds='', bo='z2:0:8'); dung(doi(lambda: not dau() and tt()['bong'] == ['1'], 20), tt()['bong'])
def nutDs(giay=12): n = doi(lambda: tim('Xem và tìm trò chuyện khác.*'), giay); dung(n is not None, [t for t, _ in ui() if t][:20]); return n
def khungO(n): return list(map(int, re.findall(r'\d+', n.get('bounds'))))
def dsMo(): return jsv("String(!!document.getElementById('bds'))", 'bong') == 'true'
def boBong(*c): L('bongdoc', ds='', bo=','.join(c or ['z2:0:1', 'z1:0:5', 'z1:1:7', 'z2:0:3', 'z2:0:4', 'z2:0:8', 'z1:0:9', 'z2:0:21', 'z2:0:22', 'z2:0:23'])); time.sleep(1.2)
@thu('Bong bóng: nút tròn cạnh ảnh ra danh sách trò chuyện, chọn cuộc khác thì mở ngay trong khung, cuộc đó có thêm ảnh trên hàng')
def _():
    sach(); boBong(); nha(); time.sleep(1); L('bong', conv='z2:0:1', anh='x1', n=2); time.sleep(.5); m = moc(); moBong('z2:0:1'); n = nutDs(); dung(doi(lambda: tim('Xem và tìm trò chuyện khác, 3 cuộc chưa đọc') is not None, 8), 'nút không ghi số cuộc chưa đọc'); a = khungO(n); b = khungO(tim('Nguyễn Thử Máy')); time.sleep(1); anh('ds-nut'); dung(a[2] <= b[0] + 2 and b[0] - a[2] < (b[2] - b[0]) * .3 and abs(a[1] - b[1]) < 6, f'nút không nằm sát bên trái ảnh đại diện: nút {a}, ảnh {b}')
    dung(doi(lambda: [x for x in nhat(m)['l'] if x['k'] == 'trang' and x['d'].get('t') == 'dau' and x['d']['ds'] == ['z2:0:1']], 5), 'app không báo hàng ảnh cho trang'); cham(*giua(n)); dung(doi(dsMo, 6), 'bấm nút mà không ra danh sách'); dung(co('Đóng danh sách trò chuyện'), 'nút không đổi dáng'); time.sleep(1); anh('ds-mo')
    L('bong', conv='z2:0:1', anh='x1', n=3); dung(doi(lambda: soBong('z2:0:1') == 3, 6), f"đang bị danh sách che mà tin mới không lên số: {soBong('z2:0:1')}"); sh('input keyevent 4'); dung(doi(lambda: not dsMo(), 6), 'nút lùi không đóng danh sách'); dung('BongActivity' in tren(), 'lùi một lần mà thu luôn khung'); dung(doi(lambda: soBong('z2:0:1') == 0, 8), 'đóng danh sách, thấy tin rồi mà số còn')
    cham(*giua(nutDs())); dung(doi(dsMo, 6)); bam('Đóng danh sách trò chuyện'); dung(doi(lambda: not dsMo(), 6), 'bấm lại nút mà không đóng danh sách'); cham(*giua(nutDs())); dung(doi(dsMo, 6)); bam('Nguyễn Thử Máy'); dung(doi(lambda: not dsMo(), 6) and 'BongActivity' in tren(), 'bấm ảnh cuộc đang mở lúc danh sách đang mở thì phải về lại cuộc đó')
    cham(*giua(nutDs())); dung(doi(dsMo, 6)); jsv("[...document.querySelectorAll('#bds button')].find(b=>/Năm/.test(b.textContent)).click(),1", 'bong'); dung(coBong('z2:0:21'), 'chọn rồi mà không mở'); dung(co('Anh Năm Thử'), 'cuộc vừa chọn không có ảnh trên hàng'); time.sleep(1.2); anh('ds-chon-xong'); dung(sorted(dsBong()) == ['z2:0:1', 'z2:0:21'], dsBong()); dung(tt()['trangBong'] == 1, 'tải lại trang')
    sh('input keyevent 4'); dung(doi(dau, 8), 'thu về mà không thấy bong bóng'); dung(dsBong()[0] == 'z2:0:21', f'cuộc vừa xem phải nằm trên cùng: {dsBong()}'); time.sleep(1); anh('ds-thu-ve'); moBong('z2:0:21'); cham(*giua(nutDs())); dung(doi(dsMo, 6)); bam('Mở trong app Một mối'); dung(doi(lambda: 'MainActivity' in tren(), 10), tren()); dung(doi(lambda: jsv('location.hash') == '#hopthu', 8), jsv('location.hash')); nha(); time.sleep(1); return f'nút {a}, ảnh {b}'
@thu('Bong bóng: đủ năm cuộc mà chọn thêm thì cuộc lâu nhất chưa đụng tới bị bỏ, cuộc vừa chọn không bị; máy hẹp vẫn vừa')
def _():
    sach(); boBong(); nha(); time.sleep(1)
    for c, t, a in [('z2:0:1', 'Nguyễn Thử Máy', 'x1'), ('z1:0:5', 'Chị Lan Thử', 'x2'), ('z1:1:7', 'Nhóm dự án thử', 'x1,x2,x3'), ('z2:0:3', 'Anh Ba Thử', 'x3'), ('z2:0:4', 'Chị Tư Thử', 'x2')]: L('bong', conv=c, ten=t, anh=a, n=12); time.sleep(.4)
    dung(len(dsBong()) == 5, dsBong()); d0 = int(re.findall(r'(\d+)', sh('wm density'))[-1]); w = coMan()[0]
    try:
        sh(f'wm density {int(w / 320 * 160)}'); time.sleep(4); moBong('z2:0:4'); time.sleep(1.5); anh('ds-hep'); o = sorted(khungO(n) for t, n in ui() if n.get('package') == GOI and re.fullmatch(f'Xem và tìm trò chuyện khác.*|(?:Nguyễn Thử Máy|Chị Lan Thử|Nhóm dự án thử|Anh Ba Thử|Chị Tư Thử){DUOI}|Mở trong app Một mối', t)); dung(len(o) == 7, f'thiếu nút: {o}'); dung(o[0][0] >= 0 and o[-1][2] <= w and all(x[2] <= y[0] + 1 for x, y in zip(o, o[1:])), f'chồng nhau hay tràn: {o}'); dung(all(x[2] - x[0] > w * .12 for x in o), o)
        for t, c in [('Năm', 'z2:0:21'), ('Sáu', 'z2:0:22')]: cham(*giua(nutDs())); dung(doi(dsMo, 6)); jsv(f"[...document.querySelectorAll('#bds button')].find(b=>/{t}/.test(b.textContent)).click(),1", 'bong'); dung(coBong(c)); dung(doi(lambda: c in dsBong(), 6), dsBong())
        time.sleep(1); anh('ds-hep-chon'); l = dsBong(); dung(sorted(l) == sorted(['z2:0:4', 'z2:0:3', 'z1:1:7', 'z2:0:21', 'z2:0:22']), l)
    finally: sach(); sh('wm density reset'); time.sleep(4)
    return f'mật độ {d0}, {l}'
@thu('Bong bóng: kéo riêng một ảnh trên hàng xuống dấu X thì chỉ bỏ cuộc đó, thả chỗ khác thì về lại chỗ cũ')
def _():
    sach(); boBong(); nha(); time.sleep(1)
    for c, t, a in [('z1:0:5', 'Chị Lan Thử', 'x2'), ('z2:0:3', 'Anh Ba Thử', 'x3'), ('z2:0:1', 'Nguyễn Thử Máy', 'x1')]: L('bong', conv=c, ten=t, anh=a, n=1); time.sleep(.4)
    moBong('z2:0:1'); time.sleep(1); w, h = coMan(); k = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160; X, Y = w // 2, int(h - (74 + 30) * k)
    def keoAnh(ten, x1, y1, chup=''):
        x, y = giua(tim(ten)); ngon('DOWN', x, y); ngon('MOVE', x + 10 * k, y + 20 * k); ngon('MOVE', (x + x1) / 2, (y + y1) / 2); ngon('MOVE', x1, y1); time.sleep(.6)
        if chup: anh(chup)
        ngon('UP', x1, y1); time.sleep(1.2)
    sh('settings put secure long_press_timeout 5000'); time.sleep(1)  # mỗi bước của cú kéo là một lệnh adb riêng, chậm hơn 0,4 giây là máy tưởng nhấn giữ
    try:
        keoAnh('Chị Lan Thử', w * .5, h * .45, 'keo-anh'); dung(tim('Chị Lan Thử') is not None and len(dsBong()) == 3, f'thả giữa màn hình mà mất: {dsBong()}'); dung(coBong('z2:0:1', 6), 'kéo mà bị tính là bấm'); keoAnh('Chị Lan Thử', X, Y, 'keo-anh-vao-x'); dung(sorted(dsBong()) == ['z2:0:1', 'z2:0:3'], dsBong()); dung(tim('Chị Lan Thử') is None and coBong('z2:0:1', 6), 'bỏ cuộc khác mà cuộc đang xem cũng đổi')
        keoAnh('Nguyễn Thử Máy', X, Y); dung(coBong('z2:0:3', 15), 'bỏ cuộc đang xem thì phải sang cuộc còn lại'); dung(dsBong() == ['z2:0:3'], dsBong()); keoAnh('Anh Ba Thử', X, Y); dung(doi(lambda: 'BongActivity' not in tren(), 8), 'bỏ hết mà khung còn mở'); time.sleep(1); dung(not dau() and dsBong() == [], dsBong())
    finally: sh('settings put secure long_press_timeout 400')
def caiBong(): sh(f'am start -n {GOI}/.BongCaiActivity'); dung(co('Chỉ trò chuyện đã chọn'))
def bamCai(ten):
    """Bấm trong trang Cài đặt bong bóng, chưa thấy thì cuộn xuống"""
    for _ in range(3):
        if tim(ten) is not None: break
        keo(.7, .4)
    return bam(ten)
def giuAnh(ten, muc): x, y = giua(tim(ten)); sh(f'input swipe {x} {y} {x} {y} 900'); dung(co(muc), [t for t, _ in ui() if t][:15]); time.sleep(.5); anh('menu-anh'); bam(muc); time.sleep(1)
@thu('Bong bóng: nhấn giữ ảnh ra menu nhiều lần liền, xê tay một chút vẫn ra menu, app không đứng lần nào')
def _():
    sach(); boBong(); nha(); time.sleep(1)
    for c, t, a in [('z1:0:5', 'Chị Lan Thử', 'x2'), ('z2:0:1', 'Nguyễn Thử Máy', 'x1')]: L('bong', conv=c, ten=t, anh=a, n=1); time.sleep(.4)
    moBong('z2:0:1'); time.sleep(1); x, y = giua(tim('Chị Lan Thử')); lau = []
    for i in range(8):
        t = time.time(); sh(f'input swipe {x} {y} {x + i % 3} {y + i % 2} 900'); dung(co('Đóng tất cả'), [t for t, _ in ui() if t][:15]); lau.append(round(time.time() - t, 1)); sh('input keyevent 4'); dung(doi(lambda: tim('Đóng tất cả') is None, 8), 'menu không đóng'); dung(coBong('z2:0:1', 6), 'nhấn giữ mà đổi cuộc')
    dung(not re.search(r'ANR in ' + GOI, sh('logcat -d | grep "ANR in"')), 'app bị báo treo'); sh('input keyevent 4'); boBong(); return f'{lau} giây'
@thu('Bong bóng: chọn được cuộc nào không cho nổi, và chỉ nổi cho những cuộc đã chọn')
def _():
    sach(); boBong(); nha(); time.sleep(1)
    for c, t, a in [('z1:0:5', 'Chị Lan Thử', 'x2'), ('z2:0:1', 'Nguyễn Thử Máy', 'x1')]: L('bong', conv=c, ten=t, anh=a, n=1); time.sleep(.4)
    moBong('z2:0:1'); time.sleep(1); giuAnh('Chị Lan Thử', 'Không nổi bong bóng cuộc này nữa'); dungDs('z2:0:1'); sh('input keyevent 4'); dung(doi(dau, 8)); boBong('z2:0:1'); L('bong', conv='z1:0:5', ten='Chị Lan Thử', n=2, anh='x2'); time.sleep(2); dung(not dau(), 'đã chặn mà vẫn nổi')
    m = moc(); noiLaiNen(); q = doi(lambda: [x['q'] for x in nhat(m)['l'] if x['k'] == 'hoi bong'], 15); dung(q and 'z1%3A0%3A5' in q[-1] and 'tru=z1%3A0%3A5' in q[-1], f'không hỏi máy chủ cuộc bị chặn có còn không, hay không nói là nó không được nổi: {q}'); caiBong(); dung(co('Không cho nổi')); time.sleep(.5); anh('cai-dat-chan'); dung(co('Chị Lan Thử', giay=5), 'không ghi tên cuộc bị chặn'); bamCai('Cho nổi lại'); time.sleep(1); dung(tim('Không cho nổi') is None, 'bấm Cho nổi lại mà còn'); nha(); L('bong', conv='z1:0:5', ten='Chị Lan Thử', n=3, anh='x2'); dung(doi(dau, 8), 'cho nổi lại rồi mà không nổi'); boBong('z1:0:5')
    try:
        caiBong(); bam('Chỉ chat riêng'); dung(doi(lambda: tt()['bong'] == ['rieng'], 20), tt()['bong']); bam('Chỉ trò chuyện đã chọn'); dung(doi(lambda: tt()['bong'] == ['1'], 20), f"hai lựa chọn không được bật cùng lúc: {tt()['bong']}"); time.sleep(1); anh('cai-dat-da-chon'); nha(); time.sleep(1); L('bong', conv='z2:0:3', ten='Anh Ba Thử', n=1, anh='x3'); time.sleep(2); dung(not dau(), 'chưa chọn mà vẫn nổi')
        mo(); dung(co('Trang thử', giay=25)); moTay('z2:0:8', 'Chị Mai Thử'); dung(doi(dau, 12), 'không tự mở được'); x, y = tamDau(); w, h = coMan(); k = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160; ngon('DOWN', x, y); ngon('MOVE', x - 60, y + 60); ngon('MOVE', w * .4, h * .7); time.sleep(.6); c = cuaSo('chỗ bỏ')[0]; xx = (c[0] + c[2]) // 2; yy = c[1] + int((c[2] - c[0]) * .32); ngon('MOVE', xx, yy); time.sleep(.6); ngon('UP', xx, yy); dung(doi(lambda: not dau(), 6), 'kéo vào X mà còn')
        L('bong', conv='z2:0:8', ten='Chị Mai Thử', n=1, anh='x2'); dung(doi(dau, 8), 'đã chọn mà có tin không nổi'); dungDs('z2:0:8'); caiBong(); dung(co('Bỏ chọn', giay=6) or (keo(.7, .4), co('Bỏ chọn', giay=5))[1], 'không thấy nút Bỏ chọn'); dung(tim('Chị Mai Thử') is not None, 'không thấy trong danh sách đã chọn'); anh('cai-dat-ds-chon'); nha(); boBong('z2:0:8'); dung(ghi(lambda: (lambda x: '</map>' in x and 'Chị Mai Thử' not in x)(riengApp('bong'))), 'cuộc bị ẩn hay xoá mà máy còn giữ tên')
    finally:
        caiBong()
        if tim('Đã chọn') is not None: bam('Chỉ trò chuyện đã chọn')
        time.sleep(1); nha()
    time.sleep(1); L('bong', conv='z2:0:3', ten='Anh Ba Thử', n=1, anh='x3'); dung(doi(dau, 8), 'tắt lựa chọn rồi mà không nổi lại'); boBong()
@thu('Bong bóng: máy chủ bản cũ chưa có danh sách trong khung thì nút mở danh sách của app chính')
def _():
    sach(); boBong(); nha(); L('dscu', bat=1); sh(f'am force-stop {GOI}'); mo(); dung(co('Trang thử', giay=30)); dung(doi(lambda: tt()['nen'] == 1, 20), tt()); nha(); time.sleep(1.5)
    try: L('bong', conv='z2:0:1', anh='x1', n=1); moBong('z2:0:1'); time.sleep(6); t = time.time(); cham(*giua(nutDs())); dung(doi(lambda: 'MainActivity' in tren(), 10), tren()); t = time.time() - t; dung(doi(lambda: jsv('location.hash') == '#hopthu', 8), jsv('location.hash'))
    finally: L('dscu', bat=0); boBong(); nha(); sh(f'am force-stop {GOI}'); mo(); co('Trang thử', giay=30); doi(lambda: tt()['nen'] == 1, 20); nha()
    return f'{t:.0f} giây'
@thu('Bong bóng: máy đang ghi đĩa nặng thì mở, nhấn giữ, thu khung vẫn không bị đứng')
def _():
    sach(); boBong(); nha(); time.sleep(1); lau = []; g0 = gio(); t0 = time.time(); L('bong', conv='z1:0:5', ten='Chị Lan Thử', n=1, anh='x2'); dung(doi(dau, 8)); dungDs('z1:0:5'); lau.append(('thường', round(time.time() - t0, 1)))
    p = subprocess.Popen(['adb', 'shell', "su 0 sh -c 'i=0; while [ $i -lt 60 ]; do dd if=/dev/zero of=/data/local/tmp/nang bs=1048576 count=250 conv=fsync 2>/dev/null; i=$((i+1)); done'"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(3)
    try:
        for i in range(4):
            t = time.time(); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy', n=i + 1, anh='x1'); dung(doi(dau, 15), 'không nổi'); moBong('z2:0:1'); a = time.time() - t; x, y = giua(tim('Chị Lan Thử')); t = time.time(); sh(f'input swipe {x} {y} {x} {y} 900'); dung(co('Đóng tất cả', giay=20), [t for t, _ in ui() if t][:15]); b = time.time() - t; sh('input keyevent 4'); dung(doi(lambda: tim('Đóng tất cả') is None, 10), 'menu không đóng')
            t = time.time(); sh('input keyevent 4'); dung(doi(dau, 20), 'thu khung mà bong bóng không hiện lại'); lau.append((round(a, 1), round(b, 1), round(time.time() - t, 1)))
        lau.append(re.sub(r'\s+', ' ', sh('su 0 cat /proc/pressure/io'))[:60])
    finally: p.kill(); sh("su 0 pkill -f 'tmp/nan[g]'"); sh('su 0 rm -f /data/local/tmp/nang')
    dung(not re.search(r'ANR in ' + GOI, sh('logcat -d | grep "ANR in"')), f'app bị báo treo {lau}'); boBong(); hien = [int(x.split()[-2]) for x in vetApp(g0) if 'lên hình sau' in x]; doi_dia = re.findall(r'(?:QueuedWork|SharedPreferencesImpl): (.*)', sh(f"logcat -d -t '{g0}' -s QueuedWork SharedPreferencesImpl")); return f'{lau}; bong bóng lên hình sau {hien} mili giây; {doi_dia[-3:]}'
# ---------- từ bản 1.0.6: hình bay lúc mở và thu. Chỉ có nghĩa khi máy bật hiệu ứng (HIEU=1), các lượt khác tắt hiệu ứng cho nhanh ----------
daNho = False
def nhoMan():
    """NHO=1: cho màn hình còn nửa số điểm ảnh mỗi chiều, chữ và nút vẫn to như cũ. Máy ảo vẽ bằng bộ xử lý nên nhờ vậy được nhiều khung hình mỗi giây hơn, gần máy thật hơn."""
    global daNho
    if daNho or os.environ.get('NHO') != '1': return
    daNho = True; w, h = coMan(); d = int(re.findall(r'\d+', sh('wm density'))[-1]); sh(f'wm size {w // 4 * 2}x{h // 4 * 2}; wm density {d // 2}'); time.sleep(6); print(f'   màn hình {coMan()}, mật độ {d // 2}', flush=True)
def hieu(k): sh('; '.join(f'settings put global {x} {k}' for x in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'))); time.sleep(.5)
def nenGia(): coGia(); sh(f'am start -n {APG}/.Nhan'); dung(doi(lambda: APG in tren(), 8), tren()); time.sleep(1.2)
def sachLop(giay=4): dung(doi(lambda: not cuaSo('hình bay'), giay, .2), f"lớp hình bay còn nằm lại {cuaSo('hình bay')}")
def dungThu(cuoc=None, giay=8):
    """Đã thu hẳn: có đúng một bong bóng, khung chat ở phía sau, không còn lớp nào che màn hình"""
    dung(doi(lambda: 'BongActivity' not in tren(), giay), tren()); dung(doi(dau, giay), 'thu về mà không thấy bong bóng'); sachLop(); dung(len(cuaSo('bong bóng')) == 1, cuaSo('bong bóng'))
    if cuoc: dung(ghi(lambda: dsBong()[:1] == [cuoc]), f'cuộc vừa xem phải nằm trên cùng: {dsBong()}')
def dungMo(cuoc, giay=25): dung(doi(lambda: 'BongActivity' in tren(), 10), tren()); dung(coBong(cuoc, giay), [t for t, _ in ui() if t][:20]); sachLop(); dung(not dau(), 'bong bóng nằm chồng lên khung chat')
def quayXem(ten, mo, lam, giay=4, lech=34):
    import muot
    tep = f'{RA}/quay-{ten}.mp4'; t = gio(); muot.quay(tep, giay + (2 if SDK <= 29 else 0), lam)  # lệnh chạm của máy ảo Android 10 có khi hơn 2 giây mới tới
    s, hong = muot.xet(muot.doc(tep, lech=lech), mo); v = vetApp(t); s['app'] = [x for x in v if 'khung, hở' in x]; print(f'   quay {ten}: {s} {hong}\n      vết: {v}', flush=True); dung(not hong, f'{ten}: {hong} {s}'); return tep, s
def bay(*l, phai=None):
    """Dựng lại từ đầu các bong bóng này trên app giả, cái cuối nằm trên cùng, đợi câu xem trước tự mất. phai: đưa sang mép phải hay mép trái"""
    nhoMan(); sach(); boBong(); nenGia()
    for c, t, a, n in l: L('bong', conv=c, ten=t, anh=a, n=n); time.sleep(.4)
    time.sleep(6.5); p = tamDau(); w, h = coMan()
    if phai is not None and (p[0] > w / 2) != phai: sh(f'input swipe {p[0]} {p[1]} {int(w * (.88 if phai else .12))} {p[1]} 450'); time.sleep(1.8); p = tamDau()
    return p
LAN, MAY = ('z1:0:5', 'Chị Lan Thử', 'x2', 3), ('z2:0:1', 'Nguyễn Thử Máy', 'x1', 2); chamGia = lambda t: re.findall(r'APPCHAM\s*(?:\(\s*\d+\))?: (.*)', sh(f"logcat -d -t '{t}' -s APPCHAM:I"))
@thu('Bong bóng mượt: bấm vào thì ảnh bay lên hàng, khung nở ra, không lúc nào mất hình hay chớp nền')
def _():
    p = bay(LAN, MAY, phai=True); _, s = quayXem('mo', True, lambda: cham(*p)); dungMo('z2:0:1'); anh('muot-mo'); return str(s)
@thu('Bong bóng mượt: nút lùi thì khung chui về ảnh, ảnh bay về chỗ cũ')
def _():
    if 'BongActivity' not in tren(): p = bay(LAN, MAY, phai=True); cham(*p); dungMo('z2:0:1'); time.sleep(1.5)
    _, s = quayXem('thu', False, lambda: sh('input keyevent 4')); dungThu('z2:0:1'); dung(APG in tren(), tren()); time.sleep(.5); anh('muot-thu'); return str(s)
@thu('Bong bóng mượt: vừa thu mà mở lại thì thấy ngay nội dung cũ, không qua khung trống')
def _():
    import muot
    if not dau(): p = bay(LAN, MAY); cham(*p); dungMo('z2:0:1'); time.sleep(1.5); sh('input keyevent 4'); dungThu()
    for _ in range(4):  # máy ảo chậm thì có lần chụp khung chat không kịp, lần đó không có hình cũ để mà xem
        t = gio(); cham(*tamDau()); dungMo('z2:0:1'); time.sleep(1.5); sh('input keyevent 4'); dungThu()
        if any('chụp khung chat' in x and 'bỏ' not in x for x in vetApp(t)): break
    else: return 'máy ảo chậm quá, bốn lần đều không chụp kịp, không thử được'
    time.sleep(1); p = tamDau(); t = gio(); tep, s = quayXem('mo-lai', True, lambda: cham(*p)); dungMo('z2:0:1'); k = min(muot.khac(tep, s['con'] - i, (0, .2, 1, .9)) for i in range(3)); dung('+' in ''.join(vetApp(t)) and any(' ms có hình lần trước' in x for x in vetApp(t)), f'app không dùng hình lần trước: {vetApp(t)}'); dung(k < .02, f'vừa mở xong mà hình trong khung còn đổi {k:.3f} {s}'); sh('input keyevent 4'); dungThu(); dung(APG in tren(), f'thu khung lại mà không về app đang dùng: {tren()}'); return f'{s}, đổi {k:.4f}'
@thu('Bong bóng mượt: vuốt cực nhanh thì bong bóng vẫn theo tới chỗ nhấc tay, không bị tính là bấm')
def _():
    p = bay(LAN, MAY, phai=True); w, h = coMan(); sh(f'input swipe {p[0]} {p[1]} {int(w * .2)} {int(h * .6)} 1'); time.sleep(2); d = dau(); dung('BongActivity' not in tren(), 'vuốt mà thành bấm'); dung(d and d[0] <= 5 and d[1] > h * .5, f'{p} {d}'); return str(d)
@thu('Bong bóng mượt: vừa bấm nút Home mà bấm bong bóng ngay thì vẫn mở, không hiện rồi tắt rồi mới hiện lại')
def _():
    import muot; kq = []  # Android 11 trở xuống giữ lệnh mở màn hình của app tới 5 giây sau khi bấm Home, không có cách tránh, chỉ được phép đợi mà không hiện rồi tắt
    for lan in ('khung còn sẵn', 'khung chưa có'):
        if lan == 'khung chưa có': sh(f'am force-stop {GOI}'); time.sleep(1); mo(); dung(co('Trang thử', giay=40)); dung(doi(lambda: tt()['bong'] == ['1'], 30), tt()['bong'])
        p = bay(LAN, MAY)
        if lan == 'khung còn sẵn': cham(*p); dungMo('z2:0:1'); time.sleep(1.5); sh('input keyevent 4'); dungThu(); time.sleep(1)
        nha(); time.sleep(.5); p = tamDau(); t = gio(); muot.quay(f"{RA}/quay-home-{'san' if 'còn' in lan else 'chua'}.mp4", 9, lambda: cham(*p), cho=.3); v = vetApp(t); print(f'   {lan}: {v}', flush=True)
        dung(not any('không cho mở' in x for x in v) and sum('lộ khung thật' in x for x in v) == 1, f'{lan}: {v}'); m = next(int(x[1:].split()[0]) for x in v if 'lộ khung thật' in x); kq.append(f'{lan} {m} ms'); dungMo('z2:0:1'); dung(m < (6500 if SDK <= 30 else 3500), kq); sh('input keyevent 4'); dungThu()
    return ', '.join(kq)
@thu('Bong bóng mượt: bấm đúp hay bấm vội vào khung đang nở thì không trúng app phía dưới')
def _():
    kq = []; w, h = coMan()  # chạm chỗ khác mà chưa tới 0,3 giây sau thì máy ảo chậm chưa kịp báo cho app cú chạm đầu, app nào cũng để lọt
    for tre in (.05, .15, .3): p = bay(MAY); t = gio(); sh(f'input tap {p[0]} {p[1]} & sleep {tre}; input tap {p[0]} {p[1]}' + (f' & input tap {int(w * .6)} {int(h * .88)}' if tre >= .3 else '') + '; wait'); time.sleep(1.5); dung('BongActivity' in tren(), f'bấm đúp cách {tre} giây mà không mở: {vetApp(t)}'); dungMo('z2:0:1'); c = chamGia(t); kq.append(c); sh('input keyevent 4'); dungThu()
    dung(not any(kq), f'cú chạm lọt xuống app phía dưới: {kq}')
@thu('Bong bóng mượt: vừa mở đã lùi, vừa thu đã mở, không bao giờ kẹt lớp che màn hình')
def _():
    kq = []; p = bay(LAN, MAY)
    for tre in (0, .1, .25, .4, .7, 1.2):
        sh(f'input tap {p[0]} {p[1]}; sleep {tre}; input keyevent 4; sleep {tre}; input tap {p[0]} {p[1]}'); time.sleep(4); sachLop(1); a, b = 'BongActivity' in tren(), bool(dau()); kq.append((tre, 'mở' if a else 'thu')); anh(f'muot-voi-{tre}'); dung(a != b, f'sau {tre} giây: khung mở {a}, bong bóng {b}'); sach(); dungThu(); nenGia(); p = tamDau()
    cham(*p); dungMo('z2:0:1'); return str(kq)
@thu('Bong bóng mượt: tin tới đúng lúc đang bay thì không mất, không lộn số')
def _():
    p = bay(LAN, MAY); q = subprocess.Popen(['adb', 'shell', f'input tap {p[0]} {p[1]}']); time.sleep(.25); L('bong', conv='z2:0:3', ten='Anh Ba Thử', anh='x3', n=4); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy', anh='x1', n=6); q.wait(); dungMo('z2:0:1'); dung(co('Anh Ba Thử'), 'người nhắn lúc đang bay không có ảnh trên hàng'); dung(ghi(lambda: soBong('z2:0:3') == 4 and soBong('z2:0:1') == 0), f"{soBong('z2:0:3')} {soBong('z2:0:1')}"); anh('muot-tin-luc-mo')
    q = subprocess.Popen(['adb', 'shell', 'input keyevent 4']); time.sleep(.3); L('bong', conv='z1:0:5', ten='Chị Lan Thử', anh='x2', n=9); q.wait(); dungThu(); dung(ghi(lambda: soBong('z1:0:5') == 9), soBong('z1:0:5')); time.sleep(1); anh('muot-tin-luc-thu'); cham(*tamDau()); dung(doi(lambda: 'BongActivity' in tren(), 10), tren()); sachLop(); sh('input keyevent 4'); dungThu()
@thu('Bong bóng mượt: trang tải chậm thì có khung với tên người đó, lùi ra vào lại bình thường, tải xong thì hiện')
def _():
    sach(); boBong(); sh(f'am force-stop {GOI}'); mo(); dung(co('Trang thử', giay=30)); dung(doi(lambda: tt()['nen'] == 1, 20), tt()); L('bongtre', ms=9000)
    try: p = bay(LAN, MAY, phai=False); quayXem('cham', True, lambda: cham(*p), 5); anh('muot-khung-xuong'); dung('BongActivity' in tren(), tren()); sachLop(1); sh('input keyevent 4'); dungThu(); p = tamDau(); cham(*p); time.sleep(1.5); anh('muot-khung-xuong-2'); dung('BongActivity' in tren(), tren()); dungMo('z2:0:1'); time.sleep(1.5); anh('muot-tai-xong')
    finally: L('bongtre')
@thu('Bong bóng mượt: đổi người trên hàng và chọn người mới trong danh sách, ảnh trượt chứ không nhảy')
def _():
    import muot
    p = bay(LAN, MAY); cham(*p); dungMo('z2:0:1'); time.sleep(1.5); a = giua(tim('Chị Lan Thử')); b = giua(tim('Nguyễn Thử Máy')); muot.quay(f'{RA}/quay-doi.mp4', 4, lambda: sh(f'input tap {a[0]} {a[1]}; sleep .8; input tap {b[0]} {b[1]}')); dung(coBong('z2:0:1')); mat = [round(k[0]) for k in muot.doc(f'{RA}/quay-doi.mp4', lech=62) if k[3] < muot.TO]; dung(not mat, f'đổi người mà ảnh chớp mất ở {mat}')
    cham(*giua(nutDs())); dung(doi(dsMo, 6)); time.sleep(1); muot.quay(f'{RA}/quay-chon.mp4', 4, lambda: jsv("[...document.querySelectorAll('#bds button')].find(b=>/Năm/.test(b.textContent)).click(),1", 'bong')); dung(coBong('z2:0:21')); dung(co('Anh Năm Thử')); mat = [round(k[0]) for k in muot.doc(f'{RA}/quay-chon.mp4', lech=62) if k[3] < muot.TO]; dung(not mat, f'thêm người mà ảnh chớp mất ở {mat}'); time.sleep(.5); anh('muot-chon-xong')
    n = sorted((khungO(n)[0], t) for t, n in ui() if n.get('package') == GOI and re.fullmatch(f'(?:Nguyễn Thử Máy|Chị Lan Thử|Anh Năm Thử){DUOI}', t)); dung(len(n) == 3, n); sh('input keyevent 4'); dungThu('z2:0:21'); return str(n)
@thu('Bong bóng mượt: đang gõ phím hay đang xem danh sách mà bấm ra ngoài thì thu gọn, chữ gõ dở còn nguyên')
def _():
    p = bay(LAN, MAY); w, h = coMan(); cham(*p); dungMo('z2:0:1'); n = oGo(); cham(*giua(n)); dung(doi(lambda: 'mInputShown=true' in sh('dumpsys input_method'), 10), 'không ra bàn phím'); sh("input text 'dang%sgo'"); time.sleep(1); ra = (int(w * .35), giua(tim('Nguyễn Thử Máy'))[1]); quayXem('thu-ban-phim', False, lambda: cham(*ra)); dungThu('z2:0:1'); dung(doi(lambda: 'mInputShown=true' not in sh('dumpsys input_method'), 6), 'bàn phím còn nằm đó'); anh('muot-thu-ban-phim')
    cham(*tamDau()); dungMo('z2:0:1'); time.sleep(1); v = jsv("document.getElementById('chu').value", 'bong'); dung((v or '').lower() == 'dang go', f'chữ gõ dở còn {v!r}'); anBP(); jsv("document.getElementById('chu').value='',1", 'bong'); cham(*giua(nutDs())); dung(doi(dsMo, 6)); time.sleep(1); quayXem('thu-danh-sach', False, lambda: cham(*ra), lech=62); dungThu('z2:0:1'); cham(*tamDau()); dung(doi(lambda: 'BongActivity' in tren(), 10)); time.sleep(2); anh('muot-mo-lai-danh-sach'); sachLop(1); sach(); sach()
@thu('Bong bóng mượt: xoay ngang và nền tối cũng bay đúng chỗ')
def _():
    p = bay(LAN, MAY); sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); time.sleep(4)
    try: p = tamDau(); import muot; muot.quay(f'{RA}/quay-ngang-mo.mp4', 4, lambda: cham(*p)); dungMo('z2:0:1'); time.sleep(1); anh('muot-ngang'); muot.quay(f'{RA}/quay-ngang-thu.mp4', 4, lambda: sh('input keyevent 4')); dungThu('z2:0:1'); anh('muot-ngang-thu')
    finally: sh('settings put system user_rotation 0'); time.sleep(3)
    sh('cmd uimode night yes'); time.sleep(3)
    try: nenGia(); cham(*tamDau()); dungMo('z2:0:1'); time.sleep(1.5); anh('muot-toi'); sh('input keyevent 4'); dungThu(); time.sleep(1); p = tamDau(); quayXem('toi-mo', True, lambda: cham(*p)); dungMo('z2:0:1'); quayXem('toi-thu', False, lambda: sh('input keyevent 4')); dungThu()
    finally: sh('cmd uimode night no'); time.sleep(3)
@thu('Bong bóng mượt: tắt màn hình lúc đang bay, tắt hiệu ứng của máy, đều không kẹt')
def _():
    p = bay(LAN, MAY); sh(f'input tap {p[0]} {p[1]}; sleep .15; input keyevent 223'); time.sleep(3); sh('input keyevent 224; wm dismiss-keyguard'); time.sleep(2.5); sachLop(1); a, b = 'BongActivity' in tren(), bool(dau()); anh('muot-tat-man'); dung(a != b, f'khung mở {a}, bong bóng {b}'); sach(); dungThu(); hieu(0)
    try: cham(*tamDau()); dungMo('z2:0:1'); sh('input keyevent 4'); dungThu('z2:0:1')
    finally: hieu(1)
    cham(*tamDau()); dungMo('z2:0:1'); bamTrang('Đóng cuộc này'); dung(coBong('z1:0:5')); bamTrang('Đóng cuộc này'); dung(doi(lambda: 'BongActivity' not in tren(), 8), tren()); time.sleep(1); dung(not dau() and dsBong() == [], dsBong()); sachLop(1); return f"sau khi tắt màn hình: {'khung mở' if a else 'thu về'}"
@thu('Bong bóng mượt: vừa bấm thu mà chính người đó nhắn tiếp thì bong bóng phải báo, trang không được tính là đã xem')
def _():
    p = bay(LAN, MAY); kq = []
    for tre in (.05, .2, .5):  # lệnh input chỉ xong khi app đã nhận phím lùi, tính từ lúc đó
        cham(*p); dungMo('z2:0:1'); time.sleep(1.5); dung(ghi(lambda: soBong('z2:0:1') == 0), soBong('z2:0:1')); m = moc(); luc = time.time(); sh('input keyevent 4'); time.sleep(tre); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy', anh='x1', chu='Nhắn thêm lúc đang thu', n=1); dungThu('z2:0:1'); dung(ghi(lambda: soBong('z2:0:1') == 1), f"tin tới {tre} giây sau khi bấm thu mà số là {soBong('z2:0:1')}")
        a = doi(lambda: [x['luc'] for x in nhat(m)['l'] if x['k'] == 'trang' and x['d'].get('t') == 'an' and x['d']['an']], 6); dung(a, 'trang không biết là đã bị cất'); kq.append(round(a[0] / 1000 - luc, 2)); time.sleep(6); p = tamDau()
    boBong(); return f'từ lúc bấm tới lúc trang biết: {kq} giây'
@thu('Bong bóng mượt: xoay máy đúng lúc đang thu thì không kẹt khung')
def _():
    p = bay(LAN, MAY); xoay = 1; sh('settings put system accelerometer_rotation 0')
    try:
        for tre in (0, .08, .16, .25, .4, .6):
            cham(*tamDau()); dungMo('z2:0:1'); time.sleep(1); sh(f'input keyevent 4 & sleep {tre}; settings put system user_rotation {xoay}; wait'); xoay = 1 - xoay; dungThu(); time.sleep(2.5); dung('BongActivity' not in tren() and dau(), f'sau {tre} giây: {tren()}')
    finally: sh('settings put system user_rotation 0'); time.sleep(3)
    boBong()
@thu('Bong bóng mượt: bong bóng nằm góc trên bên phải hay máy nằm ngang, bấm đúp vẫn là mở')
def _():
    p = bay(LAN, MAY); w, h = coMan(); cao = riengApp('bong'); cao = float((re.search(r'name="cao" value="([\d.]+)"', cao) or [0, '.28'])[1]); sh(f'input swipe {p[0]} {p[1]} {p[0] - 5} {int(h * .02)} 500'); time.sleep(1.5); p = tamDau(); anh('muot-goc-tren'); dung(p[1] < h * .2, p)
    for tre in (.08, .16, .24): sh(f'input tap {p[0]} {p[1]} & sleep {tre}; input tap {p[0]} {p[1]}; wait'); time.sleep(2.5); dung('BongActivity' in tren(), f'bấm đúp cách {tre} giây mà khung mở rồi tự thu'); sachLop(1); sh('input keyevent 4'); dungThu(); time.sleep(.8)
    sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); time.sleep(4)
    try:
        for tre in (.08, .2): p = tamDau(); sh(f'input tap {p[0]} {p[1]} & sleep {tre}; input tap {p[0]} {p[1]}; wait'); time.sleep(2.5); dung('BongActivity' in tren(), f'nằm ngang, bấm đúp cách {tre} giây mà khung tự thu'); sh('input keyevent 4'); dungThu(); time.sleep(.8)
    finally: sh('settings put system user_rotation 0'); time.sleep(3)
    p = tamDau(); sh(f'input swipe {p[0]} {p[1]} {p[0] - 5} {int(h * (cao * .86 + .07))} 500'); time.sleep(1.5); boBong()
@thu('Bong bóng mượt: mở thu mười hai lần liền không phình bộ nhớ, không sót cửa sổ nào')
def _():
    def bo(): sh(f'su 0 kill -10 $(pidof {GOI})'); time.sleep(3); return int(re.search(r'TOTAL(?: PSS)?:?\s+(\d+)', sh(f'dumpsys meminfo {GOI}'))[1]) // 1024  # tín hiệu 10: bảo máy dọn rác ngay
    p = bay(LAN, MAY); cham(*p); dungMo('z2:0:1'); sh('input keyevent 4'); dungThu(); time.sleep(3); a = bo()
    for _ in range(12): cham(*tamDau()); dung(doi(lambda: 'BongActivity' in tren() and not cuaSo('hình bay'), 10, .2), tren()); sh('input keyevent 4'); dungThu()
    time.sleep(4); b = bo(); boBong(); dung(b - a < 60, f'bộ nhớ {a} rồi {b} MB'); return f'{a} rồi {b} MB'
@thu('Bong bóng mượt: trả màn hình về cỡ cũ, bong bóng vẫn nằm trọn trong màn hình')
def _():
    global daNho
    if not daNho: return 'không đổi cỡ'
    sh('wm size reset; wm density reset'); daNho = False; time.sleep(6); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy', anh='x1', n=1); d = dauYen(); w, h = coMan(); anh('muot-tra-man'); dung(d and d[0] > -w * .06 and d[2] < w * 1.06 and d[1] > 0 and d[3] < h, (d, w, h)); boBong()
@thu('Bong bóng: tắt trong cài đặt thì thôi nổi, thông báo có tiếng thì hiện ở khay thông báo')
def _():
    def caiBong(): sh(f'am start -n {GOI}/.BongCaiActivity'); dung(co('Chỉ chat riêng'))
    caiBong(); bam('Bong bóng chat', thu=1); dung(doi(lambda: tt()['bong'] == [''], 20), tt()['bong']); L('bong', conv='z2:0:3', ten='Anh Ba Thử'); time.sleep(1.5); nha(); time.sleep(1); dung(not dau())
    caiBong(); bam('Thông báo có tiếng'); dung(doi(lambda: tt()['bong'] == ['1'], 20), tt()['bong']); nha(); time.sleep(1); L('bong', conv='z2:0:3', ten='Anh Ba Thử', chu='Tin hiện ở khay', anh='x3'); dung(coTB('Tin hiện ở khay'), 'không có thông báo'); dung(not dau(), 'đã tắt bong bóng mà vẫn nổi'); sh('cmd statusbar expand-notifications'); time.sleep(2); anh('tin-o-khay'); sh('cmd statusbar collapse'); L('bongdoc', ds='z2:0:3'); dung(doi(lambda: 'Tin hiện ở khay' not in thongBao(), 6), 'đọc ở máy khác mà thông báo còn')
    L('bonglo', lo=json.dumps([dict(conv='z2:0:3', ten='Anh Ba Thử', chu='Tin lúc rớt mạng', n='1', anh='x3')])); noiLaiNen(); r = coTB('Tin lúc rớt mạng', 20); L('bonglo'); L('bongdoc', ds='z2:0:3'); dung(r, 'hỏi bù mà không ra thông báo'); dung(doi(lambda: 'Tin lúc rớt mạng' not in thongBao(), 6))
    caiBong(); bam('Thông báo có tiếng'); bam('Bong bóng chat', thu=1); bam('Chỉ chat riêng'); dung(doi(lambda: tt()['bong'] == ['rieng'], 20), tt()['bong']); bam('Chỉ chat riêng'); dung(doi(lambda: tt()['bong'] == ['1'], 20), tt()['bong'])
@thu('Bong bóng: máy chủ bản cũ thì nói rõ phải cập nhật máy chủ')
def _():
    L('bongcu', bat=1); noiLaiNen(); time.sleep(2); sh(f'am start -n {GOI}/.BongCaiActivity'); a = co('Máy chủ của bạn đang là bản cũ.*'); anh('bong-may-chu-cu'); L('bongcu', bat=0); nha(); noiLaiNen(); time.sleep(2); sh(f'am start -n {GOI}/.BongCaiActivity'); time.sleep(2); b = tim('Máy chủ của bạn đang là bản cũ.*'); dung(a, 'không báo'); dung(b is None, 'máy chủ mới rồi mà còn báo')
@thu('Bong bóng: chưa cho phép thì chỉ rõ chỗ bật, nền tối và chữ to vẫn dễ đọc')
def _():
    sh(f'appops set {GOI} SYSTEM_ALERT_WINDOW deny'); nha(); time.sleep(1); sh(f'am start -n {GOI}/.BongCaiActivity'); a = co('Máy chưa cho Một mối hiện trên app khác.*'); b = doi(lambda: tt()['bong'] == [''], 20); anh('bong-chua-cho'); sh(f'appops set {GOI} SYSTEM_ALERT_WINDOW allow'); nha(); sh('cmd uimode night yes; settings put system font_scale 1.4'); time.sleep(3); sh(f'am start -n {GOI}/.BongCaiActivity'); time.sleep(2); anh('bong-cai-dat-toi'); c = doi(lambda: tt()['bong'] == ['1'], 20); nha(); time.sleep(1); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy', n=1); time.sleep(1.5); anh('bong-noi-toi'); moBong('z2:0:1'); time.sleep(1); anh('bong-khung-toi'); r = ro(); bamTrang('Đóng cuộc này'); sh('cmd uimode night no; settings put system font_scale 1.0'); time.sleep(2); dung(a and b and c, f'{a} {b} {c} {tt()["bong"]}'); dung(r > 90, f'nền tối: hàng nút của máy chìm vào nền, chênh {r}')
@thu('Bong bóng: Android 15 trở lên hạn chế app cài từ ngoài, xem đúng những gì chủ máy sẽ thấy')
def _():
    if SDK < 35: return 'bỏ qua, chỉ có từ Android 15'
    r = sh(f'appops set {GOI} ACCESS_RESTRICTED_SETTINGS deny; appops set {GOI} SYSTEM_ALERT_WINDOW default').strip(); sh('am start -a android.settings.action.MANAGE_OVERLAY_PERMISSION'); time.sleep(2.5)
    for _ in range(8):
        if tim('Một mối') is not None: break
        keo(.75, .35)
    anh('han-che-danh-sach'); bam('Một mối'); time.sleep(2); anh('han-che-cong-tac'); l = [t for t, _ in ui() if t]; n = tim('Allow display over other apps')
    if n is not None: cham(*giua(n)); time.sleep(2); anh('han-che-sau-khi-bam'); l += ['//'] + [t for t, _ in ui() if t]
    duoc = 'allow' in sh(f'appops get {GOI} SYSTEM_ALERT_WINDOW'); nha(); sh(f'am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:{GOI}'); time.sleep(2.5); m = tim('More options'); anh('han-che-thong-tin')
    if m is not None: cham(*giua(m)); time.sleep(1.5); anh('han-che-ba-cham'); l += ['// ba chấm:'] + [t for t, _ in ui() if t]
    nha(); sh(f'appops set {GOI} ACCESS_RESTRICTED_SETTINGS allow; appops set {GOI} SYSTEM_ALERT_WINDOW allow'); return f'{r} | bật được ngay: {duoc} | {l}'[:900]

@thu('Chia sẻ: bấm Chia sẻ một tấm ảnh ở app khác thì bảng của máy có Một mối, chọn là nhận được')
def _():
    for a, t in [('SEND', 'image/jpeg'), ('SEND', 'application/pdf'), ('SEND', 'text/plain'), ('SEND', 'video/mp4'), ('SEND_MULTIPLE', 'image/*'), ('SEND_MULTIPLE', '*/*')]: r = sh(f"cmd package query-activities --brief -a android.intent.action.{a} -c android.intent.category.DEFAULT -t '{t}'"); dung(GOI in r, f'{a} {t}: {r[:300]}')
    coGia(); mo(); dung(co('Trang thử', giay=25), tren()); jsv('window.__vao=null,window.__vaoLan=[],1'); vao('bang'); dung(bangChia(), tren()); time.sleep(2); n = None
    for _ in range(5):
        n = tim('Một mối')
        if n is not None: break
        keoBang()
    anh('bang-cua-may'); dung(n is not None, [t for t, _ in ui() if t][:40])
    for lan in range(3):  # Android 11 có lúc không nhận cú bấm vào chữ, có lúc phải kéo bảng lên mới nhận
        if lan == 2: keoBang(); n = tim('Một mối') or n
        x, y = giua(n); cham(x, y - (100 if lan == 1 else 0))
        if doi(lambda: 'MainActivity' in tren(), 8): break
        n = tim('Một mối') or n
    v = coVao(); dung(v and [x['ten'] for x in v['tep']] == ['Ảnh hiện trường.jpg'], v); x = jsv('docHet(0)').split(' '); dung((int(x[0]), x[1]) == tepGia(2), x); xongVao(); return f'{x[0]} byte'
@thu('Trang: chụm hai ngón phóng to thư, mở cuộc chat thì khoá lại')
def _():
    mo(); dung(co('Trang thử')); w, h = coMan(); co_ = lambda: float(jsv('visualViewport.scale')); chum = lambda a, b: subprocess.run([sys.executable, f'{DAY}/chum.py', str(w // 2), str(int(h * .55)), str(a), str(b)], check=True, timeout=60, capture_output=True)
    chum(200, 900); time.sleep(1); a = co_(); jsv("gui({v:'phong',co:true}),1"); time.sleep(.5); chum(200, 900); time.sleep(1); b = co_(); anh('phong-to'); x0 = float(jsv('visualViewport.pageLeft')); sh(f'input swipe {int(w * .7)} {int(h * .5)} {int(w * .3)} {int(h * .5)} 300'); time.sleep(1); x1 = float(jsv('visualViewport.pageLeft')); jsv("gui({v:'phong',co:false}),1"); time.sleep(1.5); c = co_(); chum(200, 900); time.sleep(1); d = co_(); anh('phong-khoa'); dung(a == 1 and b > 1.5 and c < 1.02 and d < 1.02, f'{a} {b} {c} {d}'); dung(x1 > x0 + 20, f'phóng to rồi mà không kéo ngang được: {x0} {x1}'); return f'{a:.2f}, {b:.2f}, về {c:.2f}, khoá {d:.2f}'
@thu('Trang: nhấn giữ ảnh và tin thoại ra menu của app, không ra menu của máy')
def _():
    kq = []; mo(); dung(co('Trang thử')); jsv("document.getElementById('giu').style.display='',document.getElementById('giu').scrollIntoView(),1"); time.sleep(1.5); o = json.loads(jsv("JSON.stringify([...document.querySelectorAll('#giu img,#giuthoai,#giuthoai button,#giuthoai input')].map(e=>{const r=e.getBoundingClientRect();return [e.id||e.tagName,r.x+(e.id==='giuthoai'?9:r.width/2),r.y+r.height/2,devicePixelRatio]}))")); tr = int(re.search(r'top=(\d+)|\[0,(\d+)\]', next(n for t, n in ui() if n.get('class') == 'android.webkit.WebView').get('bounds')).group(2) or 0)
    for ten, x, y, k in o:
        jsv('window.__giu.length=0,1'); X, Y = int(x * k), int(y * k) + tr; sh(f'input swipe {X} {Y} {X} {Y} 1000'); time.sleep(1); l = json.loads(jsv('JSON.stringify(window.__giu)')); kq.append(f'{ten}: {l}'); dung(sum(s.startswith('menu:') for s in l) == 1, kq); dung('bam' not in l, f'nhả tay mà còn tính là bấm {kq}'); dung(jsv('String(getSelection())') == '', f'{ten} bị bôi đen'); dung(GOI in tren(), tren())
    anh('nhan-giu'); jsv("document.getElementById('giu').style.display='none',1"); return '; '.join(kq)

B0, B1, B2 = os.environ.get('CAC_BAN', '1.0.7,1.0.8,1.0.9').split(',')  # bản đang thử, hai bản mới hơn trong kho giả (tot.json, tot5.json); xem may-ao-cong-khai/dung-thu.sh
def ver(): m = re.search(r'versionName=(\S+)', sh(f'dumpsys package {GOI}')); return m and m[1]
def cn(): return json.loads(jsv('JSON.stringify(window.__cn||{})') or '{}')
def xemBan(tin):
    """Đặt tờ tin ở kho giả rồi bấm Tìm bản mới trong trang, trả trạng thái cuối"""
    L('kho', tin=tin); m = moc(); jsv("window.__cn=null,gui({v:'capNhat',lam:'xem'}),1"); dung(doi(lambda: any(x['k'] == 'kho' for x in nhat(m)['l']), 20), 'không hỏi kho'); time.sleep(1); return doi(lambda: (lambda x: x.get('st') in ('san', 'loi', 'nghi') and x)(cn()), 40)
def kiem(): return sh(f'su 0 am broadcast -n {GOI}/.NhanReceiver -a kiem')  # đồng hồ nền của app, chừng 9 phút một lần
@thu('Bong bóng: hết phiên đăng nhập thì bong bóng và thông báo tin nhắn mất theo, đăng nhập lại thì nổi tiếp')
def _():
    nha(); time.sleep(1); L('bong', conv='z2:0:1', n=1, anh='x1'); dung(doi(dau, 8), f'không nổi: {dsBong()} {tt()} {tren()}'); L('dangxuat'); dung(coTB('Một mối cần đăng nhập lại', giay=20)); time.sleep(1); dung(not dau() and dsBong() == [], dsBong()); mo(); co('Đăng nhập thử|Thôi', giay=6)
    if tim('Thôi') is not None: bam('Thôi')
    if not co('Đăng nhập thử', giay=8): sh(f'am force-stop {GOI}'); mo()
    bam('Đăng nhập thử'); dung(doi(lambda: tt()['nen'] == 1 and tt()['bong'] == ['1'], 15), tt()); dung(co('Trang thử')); nha(); time.sleep(1); L('bong', conv='z2:0:1', n=1, anh='x1'); dung(doi(dau, 8), 'đăng nhập lại mà không nổi'); L('bongdoc', ds='z2:0:1')
@thu('Cập nhật: tờ tin hay tệp có gì sai thì bỏ, app giữ nguyên')
def _():
    mo(); dung(co('Trang thử')); kq = []; dung(ver() == B0, ver()); dung(xemBan('')['st'] == 'nghi', cn())
    for tin, cau in [('saiky', 'sai chữ ký'), ('saisha', 'không khớp'), ('saikhoa', 'khoá khác'), ('saigoi', 'không đúng app'), ('cu', None)]: x = xemBan(tin); kq.append(f"{tin}: {x and (x['st'], x['loi'])}"); dung(x and (x['st'] == 'loi' and cau in x['loi'] if cau else x['st'] == 'nghi'), kq)
    dung('cap-nhat' not in sh(f"su 0 find /data/data/{GOI}/cache/cap-nhat -name '*.apk*'") or not re.search(r'\.apk', sh(f"su 0 find /data/data/{GOI}/cache/cap-nhat -name '*.apk*'")), 'còn sót tệp hỏng'); return '; '.join(kq)
@thu('Cập nhật: có bản thật thì tải và kiểm, đang dùng máy hay đang gõ dở thì chưa cài')
def _():
    x = xemBan('tot'); dung(x['st'] == 'san' and x['moi']['ban'] == B1 and x['quyen'] and x['im'] == (SDK >= 31), x); r = kiem(); time.sleep(8); dung(ver() == B0, 'đang dùng máy mà cài'); jsv("addEventListener('hoiranh',window.__chan=e=>e.preventDefault()),1"); sh('input keyevent 223'); time.sleep(2); kiem(); time.sleep(12); a = ver(); sh('input keyevent 224'); time.sleep(1); moKhoa(); mo(); dung(co('Trang thử')); jsv("removeEventListener('hoiranh',window.__chan),1"); dung(a == B0, 'đang gõ dở mà cài'); return r.strip()[-60:]
def bamCaiMay():
    """Hộp hỏi cài của Android 10 và 11"""
    dung(co('Install', 'INSTALL', 'Update', 'UPDATE', giay=20), [t for t, _ in ui() if t][:20]); time.sleep(1); anh('may-hoi-cai'); bam('Install', 'INSTALL', 'Update', 'UPDATE')
@thu('Cập nhật: đang gọi thì không cài, còn việc dở thì hỏi lại trước')
def _():
    x = xemBan('tot'); dung(x['st'] == 'san', x); bam('Gọi thử'); dung(doi(lambda: tt()['c'] and tt()['tieng'], 12), tt()); jsv("gui({v:'capNhat',lam:'cai'}),1"); time.sleep(5); a = ver(); anh('cap-nhat-dang-goi'); b = tt()['c'] is not None; donCuoc(); dung(a == B0 and b, f'đang gọi mà cài: {a} {b}')
    mo(); dung(co('Trang thử')); jsv("addEventListener('hoiranh',window.__chan=e=>e.preventDefault()),1"); jsv("gui({v:'capNhat',lam:'cai'}),1"); dung(co('Còn việc đang dở'), 'không hỏi lại'); anh('cap-nhat-hoi-lai'); bam('Để sau', 'ĐỂ SAU'); time.sleep(3); jsv("removeEventListener('hoiranh',window.__chan),1"); dung(ver() == B0, 'bấm Để sau mà vẫn cài')
@thu('Cập nhật: tắt màn hình thì tự cài, đăng nhập và quyền còn nguyên, tự chờ tin lại')
def _():
    nha(); boBong(); L('bong', conv='z2:0:4', ten='Chị Tư Thử', n=2, anh='x2'); dung(doi(dau, 8), 'không nổi'); t = time.time()
    if SDK >= 31: sh('input keyevent 223'); time.sleep(2); kiem(); dung(doi(lambda: ver() == B1, 90, 1), f'{ver()}: ' + sh('logcat -d -s MotMoi | tail -5')); t = time.time() - t; dung(doi(lambda: tt()['nen'] == 1 and tt()['bong'] == ['1'], 60), tt()); sh('input keyevent 224'); time.sleep(1); moKhoa(); dung(coTB(f'Một mối đã lên bản {B1}', 15), 'không báo đã lên bản'); sh('cmd statusbar expand-notifications'); time.sleep(2); anh('da-len-ban'); sh('cmd statusbar collapse')
    else: kiem(); dung(coTB(f'Có bản {B1} của Một mối', 15), 'không báo có bản mới'); sh('cmd statusbar expand-notifications'); time.sleep(2); anh('co-ban-moi'); bam(f'Có bản {B1} của Một mối'); cai = time.time(); bamCaiMay(); dung(doi(lambda: ver() == B1, 90, 1), ver()); t = time.time() - t; dung(doi(lambda: sum(d.startswith('nền') and int(re.search(r'đã (\d+)', d)[1]) < time.time() - cai for d in tt()['duong']) == 1, 60), tt())  # chỉ đếm đường nối mở sau lúc bấm cài: bài trước tắt màn hình thì Android 10 cắt wifi, đường nối cũ của máy ảo chết mà máy chủ giả không được báo
    mo(); dung(co('Trang thử', giay=30), 'mất đăng nhập'); time.sleep(2); dung(tim(HOI_QUYEN) is None, 'hỏi quyền lại'); jsv("window.__cn=null,gui({v:'capNhat',lam:''}),1"); x = doi(lambda: cn().get('ban') and cn(), 8); dung(x and x['ban'] == B1 and x['quyen'], x); nha(); dung(doi(dau, 8) and dsBong() == ['z2:0:4'] and soBong('z2:0:4') == 2, f'lên bản mới mà mất bong bóng đang có: {dsBong()}'); L('bong', conv='z2:0:1', ten='Nguyễn Thử Máy'); dung(doi(dau, 8), 'lên bản mới mà không nổi bong bóng nữa'); boBong(); return f'{t:.0f} giây'
@thu('Cập nhật: bấm Cài ngay trong app, cài xong app tự mở lại')
def _():
    mo(); dung(co('Trang thử')); x = xemBan('tot5'); dung(x['st'] == 'san' and x['moi']['ban'] == B2, x); t = time.time(); jsv("gui({v:'capNhat',lam:'cai'}),1")
    hoi_ = SDK < 31 or doi(lambda: ver() == B2 or tim('Update', 'UPDATE') is not None and 2, 30) == 2  # Android vẫn có quyền hỏi lại, nhất là khi vừa cập nhật êm chưa lâu
    if hoi_: bamCaiMay()
    dung(doi(lambda: ver() == B2, 90, 1), f'{ver()} {cn()}'); t = time.time() - t; r = doi(lambda: 'MainActivity' in tren(), 25); time.sleep(3); anh('cai-xong-mo-lai'); tb = f'Một mối đã lên bản {B2}' in thongBao(); mo(); dung(co('Trang thử', giay=30)); dung(r or tb, 'không tự mở lại mà cũng không báo'); return f"{t:.0f} giây, {'Android hỏi lại' if hoi_ else 'không hỏi'}, {'tự mở lại' if r else 'chỉ báo để bấm mở lại'}"
@thu('Cập nhật: lên bản mới rồi thì tự mở bong bóng được')
def _(): mo(); dung(co('Trang thử', giay=30)); moTay('z2:0:8', 'Chị Mai Thử'); dung(doi(dau, 12), tren()); time.sleep(1); anh('len-ban-tu-mo'); moBong('z2:0:8'); cham(*giua(nutDs())); dung(doi(dsMo, 6), 'lên bản mới mà nút không ra danh sách'); time.sleep(1); anh('len-ban-ds'); sh('input keyevent 4'); time.sleep(1); sh('input keyevent 4'); L('bongdoc', ds='', bo='z2:0:8'); return ver()

# ---------- từ bản 1.0.7: Google đánh thức app đã đóng (Day.java), khỏi phải chạy nền kèm một dòng thông báo nằm mãi. Cần máy ảo có dịch vụ Google Play và ra được Internet. ----------
DONG_NEN = 'Đang nối với máy chủ'
def day(**p): return L('day', **p)
def daygui(k, d, **p): return json.load(urllib.request.urlopen('http://127.0.0.1:8081/daygui?' + urllib.parse.urlencode({'k': k, 'd': d, **p}), timeout=30))
def dongHan(giay=20):
    """App bị dọn hẳn khỏi bộ nhớ như máy vẫn làm, khác với bấm Buộc dừng (Buộc dừng thì Android cấm mọi thứ đánh thức app cho tới khi chủ máy mở lại)"""
    nha(); time.sleep(1.5)
    for _ in range(4):
        p = sh(f'pidof {GOI}').strip()
        if p: sh(f'su 0 kill -9 {p}')
        time.sleep(2.5)
        if not sh(f'pidof {GOI}').strip(): break
    dung(not sh(f'pidof {GOI}').strip(), 'app tự sống lại sau khi bị dọn'); doi(lambda: tt()['nen'] == 0, 5) or L('catduong'); dung(doi(lambda: tt()['nen'] == 0, 5), tt())
def reo(m, giay=10): r = doi(lambda: [x['d'] for x in nhat(m)['l'] if x['k'] == 'cuocgoi/reo'], giay); return r or []
def cheB(): return doi(lambda: DONG_NEN not in thongBao() and not re.search(r'\.CanhService[\s\S]{0,900}isForeground=true', sh(f'dumpsys activity services {GOI}')), 15)
def goiDay(giay=25, **p):
    """Gọi tới lúc app đã đóng, trả về số giây tới lúc đổ chuông"""
    m = moc(); t = time.time(); L('goitoi', **p); r = doi(lambda: 'Đang gọi Zalo tới' in thongBao(), giay, .15); t = time.time() - t; dung(r, 'không đổ chuông; ' + str([x for x in nhat(m)['l'] if x['k'] in ('day gui', 'day/nhan', 'cuocgoi/reo')])); l = reo(m); dung(l and l[0]['duong'] == 'day', f'không phải Google đánh thức: {l}'); dung(len(l) == 1, f'reo hai lần: {l}'); return t
def donTB():
    """Gỡ hết thông báo của app. Android 16 gom từ vài cái trở lên thành một nhóm, bấm vào nhóm thì chỉ mở app chứ không ra trang của từng cái."""
    sh(f'su 0 service call notification 1 s16 {GOI} i32 0'); return doi(lambda: 'Cuộc gọi nhỡ từ' not in thongBao().split('Notification List')[-1].split('mSoundNotificationKey')[0].split('mArchive')[0], 5)
def dangKeu():
    """Máy có đang phát chuông cuộc gọi không, hỏi thẳng hệ thống nên không phụ thuộc card tiếng của máy ảo"""
    return re.search(r'USAGE_NOTIFICATION_RINGTONE[^\n]*state:started|state:started[^\n]*USAGE_NOTIFICATION_RINGTONE', sh('dumpsys audio')) is not None
def tiengMay(t):
    """Vì sao không nghe chuông: nhạc chuông của máy, chế độ chuông, âm lượng, các máy phát đang có, nhật ký của hệ thống"""
    a = sh('dumpsys audio'); r = {'nhạc chuông': sh('settings get system ringtone').strip(), 'chế độ': re.findall(r'- mode \((?:internal|external)\) = \w+', a), 'âm lượng': [' '.join(x.split())[:200] for x in re.findall(r'- STREAM_RING:.*?(?=\n- STREAM)', a, re.S)][:1], 'máy phát': re.findall(r'.*AudioPlaybackConfiguration.*', a)[-6:], 'không làm phiền': sh('settings get global zen_mode').strip()}
    return ' | '.join(f'{k}: {v}' for k, v in r.items())[:1500] + ' || ' + sh(f"logcat -d -t '{t}' | grep -iE 'ringtone|NotificationPlayer|MediaPlayer|NotificationService|SoundPool|AudioService|NuPlayer' | tail -14")[:2500]
def coNhacChuong():
    """Có máy ảo không đặt sẵn nhạc chuông, lúc đó không app nào reo ra tiếng được. Chọn cho nó một bài có sẵn, như chủ máy vẫn làm."""
    c = sh('settings get system ringtone').strip(); ds = sh("content query --uri content://media/internal/audio/media --projection _id:_data --where 'is_ringtone=1'"); tep = sh('ls /system/media/audio/ringtones /product/media/audio/ringtones 2>/dev/null | head -5').split(); so = re.search(r'_id=(\d+)', ds)
    print('   nhạc chuông:', c, '| máy có sẵn', ds.count('_id='), 'bài |', tep, '|', sh('getprop ro.config.ringtone').strip(), flush=True)
    if (not c or c == 'null') and so: sh(f'settings put system ringtone content://media/internal/audio/media/{so.group(1)}'); print('   đặt lại:', sh('settings get system ringtone').strip(), flush=True)
def chuongLien(t, giay=7):
    """Chuông phải kêu, và kêu liền chừng đó giây: có lần Android tắt ngang lúc thông báo được cập nhật. Loa máy ảo lên trễ vài giây nên đợi tới lúc nghe thấy rồi mới đo."""
    if not doi(dangKeu, 10, .3): raise AssertionError('máy không phát chuông. ' + tiengMay(t))
    t1 = time.time(); tat = 0
    while time.time() - t1 < giay: tat += not dangKeu(); time.sleep(.6)
    dung(tat <= 1, f'chuông tắt ngang, {tat} lần hỏi thấy máy không còn phát'); to = lambda: (lambda x: max(Tieng.to(x[i:i + 8000]) for i in range(0, max(1, len(x) - 7999), 8000)))(Tieng.doc(4)); n = doi(lambda: (lambda v: v if v > 100 else 0)(to()), 8) or 0
    return loa(n, 100, 'chuông to', t) + f', kêu liền {giay} giây'
def batB():
    """Bài trước hỏng thì đưa app về lại chế độ đã được đánh thức"""
    day(bat=1, chan=0); sh('svc wifi enable'); sh('svc data enable'); donCuoc()
    if day()['may'] and cheB(): return
    sh(f'am force-stop {GOI}'); mo(); doi(lambda: day()['may'], 60, 1); m = moc(); nha(); doi(lambda: any(x['k'] == 'day/nhan' for x in nhat(m)['l']), 40, 1); time.sleep(2)
@thu('Đánh thức: Google cho địa chỉ, app thử thật rồi mới thôi chạy nền, hết dòng thông báo nằm mãi')
def _():
    day(bat=1); mo(); t = time.time(); r = doi(lambda: day()['may'], 420, 2); dung(r, 'Google không cho địa chỉ: ' + sh('logcat -d -s MotMoi | tail -8')); t = time.time() - t; d = day(); dung(d['ep'].startswith('https://fcm.googleapis.com/fcm/send/'), d); tr = DONG_NEN in thongBao(); anh('danh-thuc-truoc')
    time.sleep(14); m = moc(); nha(); t1 = time.time(); r = doi(lambda: DONG_NEN not in thongBao(), 60, .5); t1 = time.time() - t1; dung(r and cheB(), f"cất app rồi mà vẫn chạy nền kèm thông báo: {[x for x in nhat()['l'] if x['k'].startswith('day')]}"); dung(day()['nhan'] > 0, day()); sh('cmd statusbar expand-notifications'); time.sleep(1.5); anh('danh-thuc-sau'); sh('cmd statusbar collapse'); return f'địa chỉ sau {t:.0f} giây, hết dòng thông báo {t1:.0f} giây sau khi cất app, lúc đang thử có dòng thông báo: {tr}'
@thu('Dò chuông: vì sao có máy hiện cuộc gọi mà không ra tiếng')
def _():
    def xem(ten):
        t = gio(); L('goitoi'); dung(coTB('Đang gọi Zalo tới', 15), 'không hiện'); k = []; t1 = time.time()
        while time.time() - t1 < 7: k.append(f'{time.time() - t1:.1f}:{"kêu" if dangKeu() else "im"}'); time.sleep(.3)
        a, n = sh('dumpsys audio'), sh('dumpsys notification --noredact'); print(f'### {ten}: {" ".join(k)} | to {Tieng.to(Tieng.doc(2)):.0f}', flush=True)
        print('   focus:', ' / '.join(x.strip() for x in re.findall(r'Audio Focus stack entries.*?(?=\n\s*\n\s*\n|\n\s*No external|\n Notify)', a, re.S)[:1])[:1500].replace('\n', ' ; '), flush=True)
        print('   thông báo:', [x.strip() for x in n.split('\n') if re.search(r'mSoundNotificationKey|mVibrateNotificationKey|mDisableNotificationEffects|mCallState|mListenerHints|ListenerHints|mInCall|mUseAttention|mNotificationPulse|disable_effects|RateLimit', x)][:30], flush=True)
        i = n.find('Zen Log'); print('   zen:', n[i:i + 200].replace('\n', ' ; '), [x.strip() for x in n.split('\n') if 'disable_effects' in x][-4:], flush=True)
        r = n[n.find('Đang gọi Zalo tới') - 2500:][:4000]; print('   bản ghi:', [x.strip()[:160] for x in r.split('\n') if re.search(r'flags=|mImportance|importance|sound|Sound|mIntercept|mHidden|mSuppressed|groupKey|mAttributes|mPostSilently|mIsInterruptive|mAudiblyAlerted|tickerText', x)][:40], flush=True)
        print('   nhật ký:', sh(f"logcat -d -v time -t '{t}' | grep -vE 'chromium|cr_|GC|art ' | grep -iE 'notif|ringtone|audio|media|vibrat|focus|interrupt|MotMoi' | tail -60"), flush=True); donCuoc(); time.sleep(2)
    print('   trước mọi cuộc, focus:', re.findall(r'Audio Focus stack entries.*?(?=\n\s*\n\s*\n)', sh('dumpsys audio'), re.S)[:1], flush=True)
    sh("cmd notification post -t Thu tag1 xinchao"); k = [bool(re.search('state:started', sh('dumpsys audio'))) for _ in range(6)]; print('### lệnh thông báo thường của hệ thống:', k, flush=True)
    day(bat=0); kiem(); doi(lambda: tt()['nen'] == 1, 40); nha(); time.sleep(2); xem('app chạy nền, màn hình đang mở'); L('goitoi'); time.sleep(3); donCuoc()
    batB(); dongHan(); xem('app đã đóng, màn hình đang mở'); dongHan(); sh('input keyevent 223'); time.sleep(3); xem('app đã đóng, màn hình tắt'); sh('input keyevent 224'); sh('wm dismiss-keyguard'); time.sleep(1); dongHan(); mo(); time.sleep(4); xem('đang mở app')
@thu('Đánh thức: app đã bị dọn khỏi bộ nhớ, có người gọi vẫn đổ chuông, từ chối được')
def _():
    batB(); coNhacChuong(); dongHan(); t0 = gio(); g = goiDay(); time.sleep(2); anh('danh-thuc-goi'); n = chuongLien(t0); dung(doi(lambda: dichVu('CanhService'), 5), 'đang đổ chuông mà không giữ app sống'); m = moc(); L('het', ly='Cuộc gọi nhỡ'); dung(coTB('Cuộc gọi nhỡ từ Nguyễn Thử Máy', 15), 'không báo nhỡ'); dung(doi(lambda: 'Đang gọi Zalo tới' not in thongBao(), 6), 'hết cuộc mà còn chuông'); dung(cheB(), 'hết cuộc mà dòng chạy nền còn nằm đó')
    ds = []
    for _ in range(3): dongHan(); ds.append(goiDay()); L('het', ly='Đã nghe trên máy khác'); dung(doi(lambda: 'Đang gọi Zalo tới' not in thongBao(), 12), 'nghe máy khác mà vẫn kêu'); time.sleep(1.5)
    dongHan(); goiDay(); time.sleep(1.2); t = time.time(); W, H = coMan(); nutGoi('Từ chối') if 'GoiActivity' in tren() else cham(int(W * .3), int(H * (.159 if SDK == 29 else .192))); # thông báo nổi không phải cửa sổ đang nhận phím nên uiautomator không thấy nút của nó, phải bấm theo chỗ
    dung(doi(lambda: 'Đang gọi Zalo tới' not in thongBao(), 12, .2), 'bấm Từ chối mà vẫn kêu'); tc = time.time() - t; dung(doi(lambda: tt()['c'] is None, 8), 'máy chủ không biết là đã từ chối'); time.sleep(1.5)
    dung(thongBao().count('Cuộc gọi nhỡ từ Nguyễn Thử Máy') < 6, 'báo nhỡ thừa'); return f'đổ chuông sau {g:.1f} giây, ba lần sau {", ".join(f"{x:.1f}" for x in ds)}, {n}, bấm Từ chối {tc:.1f} giây sau thì im'
@thu('Đánh thức: người gọi có ảnh đại diện: chuông không tắt ngang, lần sau có ảnh ngay')
def _():
    batB(); dongHan(); t0 = gio(); goiDay(anh='x2'); n = chuongLien(t0, 9); donCuoc(); dung(doi(lambda: sh(f'su 0 ls /data/data/{GOI}/cache/nguoi-goi').strip().endswith('.png'), 8), 'không để dành ảnh: ' + sh(f'su 0 ls -la /data/data/{GOI}/cache/nguoi-goi')); dongHan(); t0 = gio(); goiDay(anh='x2'); time.sleep(1.5); anh('danh-thuc-co-anh'); dung(re.search(r'android\.largeIcon=Icon|largeIcon=Icon|android\.largeIcon', thongBao()), 'thông báo không có ảnh'); n2 = chuongLien(t0, 9); donCuoc(); dung(doi(lambda: not dangKeu(), 6), 'hết cuộc mà loa còn kêu'); return f'lần đầu {n}; lần sau {n2}'
@thu('Đánh thức: khoá máy bằng mã PIN, app đã đóng: sáng màn hình, nghe được, micro chạy')
def _():
    batB(); sh('locksettings set-pin 1234'); dongHan(); sh('input keyevent 223'); time.sleep(4); t0 = gio(); g = goiDay(); dung(doi(lambda: 'Awake' in sh('dumpsys power | grep mWakefulness='), 8), 'màn hình không sáng'); dung(doi(lambda: 'GoiActivity' in tren(), 8), tren()); time.sleep(2); anh('danh-thuc-khoa'); noi_ = lambda: (tt()['c'] or {}).get('st') == 'noi' and tt()['tieng']
    for lan in range(1, 6):
        nutGoi('Nghe')
        if doi(noi_, 4): break
    dung(noi_(), tt()); t1 = gio(); time.sleep(6); k = khung(4); m = mic(t1); anh('danh-thuc-khoa-noi'); dung(k > 45, f'{k} khung một giây'); nutGoi('Kết thúc'); dung(doi(lambda: tt()['c'] is None, 8)); time.sleep(2); moKhoa(); dung(cheB(), 'gọi xong mà dòng chạy nền còn nằm đó'); return f'chuông sau {g:.1f} giây, bấm Nghe {lan} lần, {k:.0f} khung/giây, {m}'
@thu('Đánh thức: máy ngủ sâu, app không được miễn tiết kiệm pin, vẫn đổ chuông')
def _():
    batB(); sh(f'dumpsys deviceidle whitelist -{GOI}'); dongHan(); sh(f'am set-standby-bucket {GOI} rare'); sh('input keyevent 223'); sh('dumpsys battery unplug'); r = sh('dumpsys deviceidle force-idle'); time.sleep(12); st = sh('dumpsys deviceidle get deep').strip()
    try: g = goiDay(40); v = doi(lambda: 'GoiActivity' in tren() and 'Awake' in sh('dumpsys power | grep mWakefulness='), 10)
    finally: sh('dumpsys deviceidle unforce'); sh('dumpsys battery reset'); sh(f'dumpsys deviceidle whitelist +{GOI}'); sh(f'am set-standby-bucket {GOI} active')
    dung('IDLE' in st, r + st); anh('danh-thuc-ngu'); dung(v, tren()); donCuoc(); return f'{g:.1f} giây, {st}'
@thu('Đánh thức: mất mạng lúc có người gọi, có mạng lại thì báo cuộc nhỡ đúng một lần, không đổ chuông muộn')
def _():
    batB(); donTB(); dongHan(); c0 = thongBao().count('Cuộc gọi nhỡ từ'); sh('svc wifi disable'); sh('svc data disable'); time.sleep(4); L('goitoi'); time.sleep(3); L('het', ly='Cuộc gọi nhỡ'); time.sleep(33); sh('svc wifi enable'); sh('svc data enable'); t = time.time(); kq = []
    dung(doi(lambda: (kq.append(1) if 'Đang gọi Zalo tới' in thongBao() else None) or thongBao().count('Cuộc gọi nhỡ từ') > c0, 150, 1), 'không báo cuộc nhỡ'); t = time.time() - t; time.sleep(6); dung(not kq, 'đổ chuông cho cuộc đã hết'); return f'{t:.0f} giây sau khi có mạng'
@thu('Đánh thức: tin gọi tới trễ, cuộc đã hết từ lâu: tự tắt chuông, chỉ báo nhỡ')
def _():
    batB(); dongHan(); daygui('cuocgoi', json.dumps({'c': {'so': 987001, 'st': 'do', 'ten': 'Khách Gọi Trễ', 'conv': 'z2:0:1', 'anh': '', 'di': False}})); dung(coTB('Vừa có cuộc gọi từ Khách Gọi Trễ', 30), 'không báo'); dung(doi(lambda: 'Đang gọi Zalo tới' not in thongBao(), 6), 'chuông còn kêu')
@thu('Đánh thức: nhắc việc và bong bóng tới lúc app đã đóng')
def _():
    batB(); dongHan(); L('nhac'); dung(coTB('Tới giờ: Gửi báo giá', 30), 'không nhắc việc'); boBong() if dau() else None; dongHan(); L('bong', conv='z2:0:4', ten='Chị Tư Thử', n=2, anh='x2'); t = time.time(); dung(doi(dau, 60), f'không nổi bong bóng: {day()}'); t = time.time() - t; time.sleep(1); anh('danh-thuc-bong'); L('bongdoc', ds='z2:0:4'); r = doi(lambda: 'z2:0:4' not in dsBong() or soBong('z2:0:4') == 0, 40); dung(r, 'đọc ở máy khác mà số chưa đọc còn nguyên'); boBong(); return f'bong bóng sau {t:.0f} giây'
@thu('Đánh thức: nút Thử đổ chuông')
def _():
    batB(); mo(); dung(co('Trang thử', giay=30)); m = moc(); sh(f'am start -n {GOI}/.QuyenActivity'); time.sleep(2)
    for _ in range(6):
        if tim('Thử đổ chuông') is not None: break
        keo(.8, .3)
    time.sleep(1); anh('danh-thuc-nut-thu'); dung(tim('App đóng rồi máy vẫn được đánh thức.*') is not None, [t for t, _ in ui() if t]); bam('Thử đổ chuông'); time.sleep(1); anh('danh-thuc-nut-thu-bam'); dung(any(x['k'] == 'day/thugoi' for x in nhat(m)['l']), 'máy chủ không nhận được'); sh('input keyevent 4'); dongHan(); sh('input keyevent 223'); t = time.time()
    dung(coTB('Thử chuông Một mối', 40), 'không đổ chuông thử'); t = time.time() - t; time.sleep(2.5); anh('danh-thuc-thu-reo'); dung('Awake' in sh('dumpsys power | grep mWakefulness='), 'màn hình không sáng'); dung(doi(lambda: 'Thử chuông Một mối' not in thongBao(), 45, 1), 'chuông thử không tự tắt'); time.sleep(2); dung('Cuộc gọi nhỡ từ Thử chuông' not in thongBao(), 'cuộc thử mà báo nhỡ'); moKhoa()
@thu('Đánh thức: máy chặn thì quay lại chạy nền và nói thật, sửa xong thì thử lại được')
def _():
    batB(); donTB(); dongHan(); mo(); time.sleep(2); nha(); sh('settings put global auto_time 0'); di = lambda phut: sh(f"su 0 date @$(( $(date +%s) + {phut * 60} ))"); nhan0 = day()['nhan']; day(chan=1)
    try:
        dongHan(); L('goitoi'); time.sleep(8); dung('Đang gọi Zalo tới' not in thongBao(), 'chặn rồi mà vẫn tới'); L('het', ly='Cuộc gọi nhỡ'); time.sleep(1); dung(day()['hut'] >= 2, day()); dung(kiem()); time.sleep(8); dung(coTB('Cuộc gọi nhỡ từ Nguyễn Thử Máy', 5), 'kiểm định kỳ mà không báo cuộc nhỡ'); dung('Điện thoại đang chặn Một mối' not in thongBao(), 'kết luận sớm quá'); di(11); kiem(); dung(coTB('Điện thoại đang chặn Một mối', 20), 'không nói cho chủ máy biết'); dung(doi(lambda: tt()['nen'] == 1, 20), 'không quay lại chạy nền'); dung(coTB(DONG_NEN, 8) or coTB('mất mạng', 1), 'chạy nền mà không có dòng thông báo'); sh('cmd statusbar expand-notifications'); time.sleep(1.5); anh('danh-thuc-bi-chan'); bam('Điện thoại đang chặn Một mối'); time.sleep(2.5); dung('QuyenActivity' in tren(), tren())
        for _ in range(6):
            if tim('Thử đổ chuông') is not None: break
            keo(.8, .3)
        anh('danh-thuc-bi-chan-quyen'); dung(tim('Máy đang chặn, app đóng rồi.*') is not None, [t for t, _ in ui() if t]); day(chan=0); bam('Thử đổ chuông'); nha(); dung(coTB('Thử chuông Một mối', 30), 'thử chuông không reo'); dung(doi(lambda: 'Thử chuông Một mối' not in thongBao(), 45, 1)); mo(); time.sleep(3); nha(); dung(doi(lambda: cheB(), 90, 2), 'sửa rồi mà vẫn chạy nền'); dung('Điện thoại đang chặn Một mối' not in thongBao(), 'hết bị chặn mà còn báo')
    finally: day(chan=0); sh(f"su 0 date @{int(time.time())}"); sh('settings put global auto_time 1')
    dongHan(); return f'gọi lại sau {goiDay():.1f} giây' + (donCuoc() or '')
@thu('Đánh thức: máy chủ lùi về bản cũ thì app chạy nền lại, lên lại bản mới thì thôi')
def _():
    batB(); donTB(); dongHan(); day(bat=0); kiem(); dung(doi(lambda: tt()['nen'] == 1, 40), 'không ai đánh thức nữa mà app không chạy nền lại'); dung(coTB(DONG_NEN, 15), 'chạy nền mà không có dòng thông báo'); L('goitoi'); dung(coTB('Đang gọi Zalo tới', 10), 'máy chủ cũ gọi mà im'); donCuoc(); day(bat=1); mo(); dung(co('Trang thử', giay=30)); sh('svc wifi disable'); sh('svc data disable'); time.sleep(3); sh('svc wifi enable'); sh('svc data enable'); m = moc(); r = doi(lambda: any(x['k'] == 'day/tt' for x in nhat(m)['l']) and day()['may'], 90, 1); nha(); dung(doi(cheB, 120, 2), f'máy chủ lên lại mà vẫn chạy nền: {r} {day()}'); dongHan(); g = goiDay(); donCuoc(); return f'{g:.1f} giây'
@thu('Đánh thức: hết phiên đăng nhập, app đã đóng thì vẫn báo, đăng nhập lại thì chạy tiếp')
def _():
    batB(); dongHan(); L('dangxuat'); day(bo=1); kiem(); dung(coTB('Một mối cần đăng nhập lại', 20), 'không báo'); mo(); time.sleep(3); m = moc()
    if not co('Đăng nhập thử', giay=10): sh(f'am force-stop {GOI}'); mo()
    bam('Đăng nhập thử'); dung(doi(lambda: day()['may'], 60, 1), 'đăng nhập lại mà không đăng ký'); time.sleep(12); nha(); dung(doi(lambda: any(x['k'] == 'day/nhan' for x in nhat(m)['l']), 60, .5)); dung(cheB(), 'vẫn chạy nền'); dongHan(); g = goiDay(); donCuoc(); return f'{g:.1f} giây'
@thu('Đánh thức: khởi động lại máy, chưa mở app vẫn đổ chuông')
def _():
    batB(); log(); adb('reboot'); time.sleep(10); adb('wait-for-device', het=180); dung(doi(lambda: sh('getprop sys.boot_completed').strip() == '1', 180, 3)); t = time.time(); ok = None
    for lan in range(1, 7):
        L('goitoi'); ok = coTB('Đang gọi Zalo tới', 28)
        if ok: break
        donCuoc()
    t = time.time() - t; dung(ok, 'không đổ chuông'); time.sleep(1.5); anh('danh-thuc-khoi-dong'); donCuoc(); time.sleep(3); dung(cheB(), 'khởi động lại xong thì dòng chạy nền nằm mãi'); return f'cuộc thứ {lan}, {t:.0f} giây sau khi máy lên'

s = open(f'{RA}/logcat.txt').read() if os.path.exists(f'{RA}/logcat.txt') else ''; s += log(); loi = re.findall(r'FATAL EXCEPTION[\s\S]{0,1500}', s) + re.findall(r'.*ANR in ' + GOI + '.*', s); loi = [x for x in loi if GOI in x]
KQ.append((not loi, 'App không sập lần nào', loi[0][:900] if loi else '')); treo(); open(f'{RA}/nhat-ky-app.txt', 'w').write('\n'.join(x for x in s.split('\n') if re.search('MotMoi|chromium|QueuedWork|SharedPreferencesImpl', x)))
catDai = lambda v: v[:300] if isinstance(v, str) else {k: catDai(w) for k, w in v.items()} if isinstance(v, dict) else [catDai(w) for w in v[:200]] if isinstance(v, list) else v
json.dump([catDai(x) for x in nhat()['l']], open(f'{RA}/may-chu.json', 'w'), ensure_ascii=False, indent=0); may.kill(); Tieng.p.kill()  # cắt chuỗi dài (tiếng thu, tệp), không thì phần cần xem bị đẩy mất
dat = sum(k for k, _, _ in KQ); im = sum('KHÔNG ĐO' in str(b) for k, _, b in KQ if k); t = '\n'.join(f"{'ĐẠT  ' if k else 'HỎNG '} {a}{' | ' + str(b) if b else ''}" for k, a, b in KQ); open(f'{RA}/ket-qua.txt', 'w').write(f'Android API {SDK}: {dat}/{len(KQ)}, trong đó {im} bài không đo được tiếng\n{t}\n'); print(f'\n===== {dat}/{len(KQ)} =====\n{t}'); sys.exit(0 if dat == len(KQ) else 1)
