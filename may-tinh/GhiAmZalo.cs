// GhiAmZalo: chạy cạnh Zalo PC trên Windows 10, 11. Thấy Zalo đang gọi thì ghi âm, gọi xong thì gửi bản ghi vào app Một mối rồi xoá bản trên máy.
// Kênh trái là micro của mình, kênh phải là tiếng phát ra loa hoặc tai nghe (tiếng bên kia). Chỉ gửi tới đúng địa chỉ app trong mã nối, không gửi đi đâu khác.
// Không đụng vào Zalo: chỉ hỏi Windows xem chương trình gọi của Zalo có đang dùng micro không.
// Viết theo C# 5 để máy Windows nào cũng tự dựng được bằng csc.exe có sẵn (xem dung.sh và README).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Ghi âm Zalo cho app Một mối")]
[assembly: AssemblyProduct("Ghi âm Zalo")]
[assembly: AssemblyCompany("Một mối")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace GhiAmZalo
{
    /* ---------- chỗ để dữ liệu, cấu hình, nhật ký ---------- */
    static class Cho
    {
        public const string Ban = "1.1";
        public static readonly string Goc = Environment.GetEnvironmentVariable("GHIAM_DIR") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GhiAmZalo");
        public static readonly string Tam = Path.Combine(Goc, "cho-gui"), Hong = Path.Combine(Goc, "khong-gui-duoc");
        static readonly object khoa = new object();
        public static void Ghi(string s)
        {
            lock (khoa) try { string f = Path.Combine(Goc, "nhat-ky.txt"); FileInfo i = new FileInfo(f); if (i.Exists && i.Length > 1000000) { File.Delete(f + ".cu"); File.Move(f, f + ".cu"); } File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + s + "\r\n", Encoding.UTF8); } catch { }
        }
    }
    class CauHinh
    {
        public string U = "", M = "", Ten = ""; public bool Tu = true;
        static string F { get { return Path.Combine(Cho.Goc, "cau-hinh.json"); } }
        static readonly byte[] Muoi = Encoding.ASCII.GetBytes("GhiAmZalo");
        public bool Co { get { return U != "" && M != ""; } }
        public static CauHinh Doc()
        {
            CauHinh c = new CauHinh();
            try
            {
                Dictionary<string, object> d = Json.Doc(File.ReadAllText(F, Encoding.UTF8)); c.U = Json.Chu(d, "u"); c.Ten = Json.Chu(d, "ten"); c.Tu = Json.Chu(d, "tu") != "False"; string m = Json.Chu(d, "m");
                if (m != "") c.M = Encoding.ASCII.GetString(ProtectedData.Unprotect(Convert.FromBase64String(m), Muoi, DataProtectionScope.CurrentUser));
            }
            catch (FileNotFoundException) { }
            catch (Exception e) { Cho.Ghi("đọc cấu hình: " + e.Message); }
            return c;
        }
        /// Mã của máy này được Windows khoá theo tài khoản Windows đang dùng
        public void Luu()
        {
            Dictionary<string, object> d = new Dictionary<string, object>(); d["u"] = U; d["ten"] = Ten; d["tu"] = Tu; d["m"] = M == "" ? "" : Convert.ToBase64String(ProtectedData.Protect(Encoding.ASCII.GetBytes(M), Muoi, DataProtectionScope.CurrentUser));
            string t = F + ".moi"; File.WriteAllText(t, Json.Viet(d), Encoding.UTF8); if (File.Exists(F)) File.Delete(F); File.Move(t, F);
        }
        /// Mã nối dán từ app: base64url của {"u":địa chỉ,"m":mã}
        public static CauHinh TuMa(string s)
        {
            s = Regex.Replace(s ?? "", @"\s+", "").Replace('-', '+').Replace('_', '/'); while (s.Length % 4 != 0) s += "=";
            Dictionary<string, object> d; try { d = Json.Doc(Encoding.UTF8.GetString(Convert.FromBase64String(s))); } catch { throw new Exception("Mã này không đúng. Chép lại trọn mã trong app, mục Cài đặt, Ghi âm cuộc gọi."); }
            CauHinh c = new CauHinh(); c.U = Json.Chu(d, "u").TrimEnd(new char[] { '/' }); c.M = Json.Chu(d, "m"); Uri u;
            if (!Regex.IsMatch(c.M, "^[A-Za-z0-9_-]{43}$") || !Uri.TryCreate(c.U, UriKind.Absolute, out u) || !(u.Scheme == "https" || (u.Scheme == "http" && u.IsLoopback))) throw new Exception("Mã này không đúng. Chép lại trọn mã trong app, mục Cài đặt, Ghi âm cuộc gọi."); return c;
        }
    }
    static class Json
    {
        public static Dictionary<string, object> Doc(string s) { return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(s) ?? new Dictionary<string, object>(); }
        public static string Viet(object o) { return new JavaScriptSerializer().Serialize(o); }
        public static string Chu(Dictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v != null ? Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture) : ""; }
    }

    /* ---------- giao diện âm thanh của Windows (WASAPI) ---------- */
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int flow, uint mask, out IMMDeviceCollection c);
        [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice d);
    }
    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceCollection { [PreserveSig] int GetCount(out uint n); [PreserveSig] int Item(uint i, out IMMDevice d); }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, uint ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
        [PreserveSig] int OpenPropertyStore(uint a, out IntPtr p);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetState(out uint s);
    }
    [ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        [PreserveSig] int Initialize(int mode, uint flags, long buf, long per, IntPtr fmt, IntPtr ses);
        [PreserveSig] int GetBufferSize(out uint n);
        [PreserveSig] int GetStreamLatency(out long n);
        [PreserveSig] int GetCurrentPadding(out uint n);
        [PreserveSig] int IsFormatSupported(int mode, IntPtr fmt, out IntPtr gan);
        [PreserveSig] int GetMixFormat(out IntPtr fmt);
        [PreserveSig] int GetDevicePeriod(out long a, out long b);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr h);
        [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    }
    [ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr p, out uint n, out uint co, out ulong viTri, out ulong luc);
        [PreserveSig] int ReleaseBuffer(uint n);
        [PreserveSig] int GetNextPacketSize(out uint n);
    }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr g, uint f, out IntPtr c);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr g, uint f, out IntPtr v);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionEnumerator { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object c); }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionControl2
    {
        [PreserveSig] int GetState(out int s);
        [PreserveSig] int GetDisplayName(out IntPtr p);
        [PreserveSig] int SetDisplayName(IntPtr p, IntPtr g);
        [PreserveSig] int GetIconPath(out IntPtr p);
        [PreserveSig] int SetIconPath(IntPtr p, IntPtr g);
        [PreserveSig] int GetGroupingParam(out Guid g);
        [PreserveSig] int SetGroupingParam(IntPtr p, IntPtr g);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr p);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr p);
        [PreserveSig] int GetSessionIdentifier(out IntPtr p);
        [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr p);
        [PreserveSig] int GetProcessId(out uint pid);
    }
    static class Win
    {
        public const int LOA = 0, MIC = 1; // eRender, eCapture
        public static void Loi(int hr, string viec) { if (hr < 0) throw new COMException(viec, hr); }
        public static void Tha(object o) { if (o != null && Marshal.IsComObject(o)) Marshal.ReleaseComObject(o); }
        /// Đồng hồ chung của Windows, đơn vị 100 nano giây, cùng gốc với giờ mà WASAPI đóng lên từng gói tiếng
        public static long Gio() { return (long)(Stopwatch.GetTimestamp() * (10000000.0 / Stopwatch.Frequency)); }
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
        delegate bool Moi(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] static extern bool EnumWindows(Moi f, IntPtr l);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
        /// Tên trên cửa sổ gọi của Zalo, thường có tên người đang gọi
        public static string TenCuaSo(HashSet<int> pid)
        {
            string tot = ""; Moi f = delegate(IntPtr h, IntPtr l) { uint p; GetWindowThreadProcessId(h, out p); if (pid.Contains((int)p) && IsWindowVisible(h)) { StringBuilder s = new StringBuilder(200); GetWindowText(h, s, 200); if (s.Length > tot.Length) tot = s.ToString(); } return true; };
            try { EnumWindows(f, IntPtr.Zero); } catch { } GC.KeepAlive(f); return tot;
        }
    }

    /* ---------- đổi tần số về 16 kHz, một kênh ---------- */
    class DoiTan
    {
        const int PHA = 512, HZ = 16000; readonly double buoc; readonly int nua; readonly float[][] bo; float[] x = new float[0]; int co; double t;
        public DoiTan(int hz)
        {
            buoc = (double)hz / HZ; double cat = Math.Min(1.0, 1 / buoc) * 0.94; nua = (int)Math.Ceiling(16 * Math.Max(1.0, buoc)); bo = new float[PHA + 1][];
            for (int p = 0; p <= PHA; p++) { float[] h = new float[2 * nua]; double tong = 0; for (int k = 0; k < 2 * nua; k++) { double d = (k - nua + 1) - (double)p / PHA, w = Math.Abs(d) >= nua ? 0 : 0.5 + 0.5 * Math.Cos(Math.PI * d / nua), a = Math.PI * d * cat, v = w * (Math.Abs(a) < 1e-9 ? 1 : Math.Sin(a) / a); h[k] = (float)v; tong += v; } for (int k = 0; k < h.Length; k++) h[k] = (float)(h[k] / tong); bo[p] = h; }
            x = new float[nua * 2]; co = nua - 1; t = nua - 1;
        }
        public void Them(float[] v, int n, List<short> ra)
        {
            if (co + n > x.Length) Array.Resize(ref x, (co + n) * 2); Array.Copy(v, 0, x, co, n); co += n;
            while (true)
            {
                int i = (int)t; if (i + nua >= co) break; float[] h = bo[(int)Math.Round((t - i) * PHA)]; double s = 0; int a = i - nua + 1; for (int k = 0; k < h.Length; k++) s += h[k] * x[a + k]; s *= 32767; ra.Add((short)(s > 32767 ? 32767 : s < -32768 ? -32768 : s)); t += buoc;
            }
            int bot = (int)t - nua + 1; if (bot > 0) { Array.Copy(x, bot, x, 0, co - bot); co -= bot; t -= bot; }
        }
    }

    /* ---------- thu một phía: micro, hoặc tiếng đang phát ra loa ---------- */
    class Thu : IDisposable
    {
        public const int HZ = 16000; const int LECH = HZ / 25; // lệch quá 40 mili giây mới nắn lại
        readonly int phia; readonly long goc; public string Id = ""; IAudioClient c; IAudioCaptureClient cc; int kenh, bit, hz; bool thuc; DoiTan doi; byte[] tho = new byte[0]; float[] mot = new float[0]; readonly List<short> ra = new List<short>();
        /// Tiếng đã xếp đúng giờ, chưa ghi ra tệp. Het là số mẫu tính từ lúc bắt đầu ghi.
        public readonly List<short> Kho = new List<short>(); public long Het; public int To; public bool Mo { get { return cc != null; } }
        public Thu(int phia, long goc) { this.phia = phia; this.goc = goc; }
        /// id: đúng thiết bị Zalo đang dùng, null thì lấy thiết bị mặc định của Windows
        public void Bat(IMMDeviceEnumerator e, string id)
        {
            Dispose(); IMMDevice d = null; IntPtr f = IntPtr.Zero; object o;
            try
            {
                if (id == null || e.GetDevice(id, out d) < 0 || d == null) Win.Loi(e.GetDefaultAudioEndpoint(phia, phia == Win.MIC ? 2 : 0, out d), phia == Win.MIC ? "không thấy micro" : "không thấy loa");
                Win.Loi(d.GetId(out Id), "mã thiết bị"); Guid g = typeof(IAudioClient).GUID; Win.Loi(d.Activate(ref g, 23, IntPtr.Zero, out o), "mở thiết bị"); c = (IAudioClient)o; Win.Loi(c.GetMixFormat(out f), "dạng tiếng");
                int loai = (ushort)Marshal.ReadInt16(f, 0); kenh = Marshal.ReadInt16(f, 2); hz = Marshal.ReadInt32(f, 4); bit = Marshal.ReadInt16(f, 14); if (loai == 0xFFFE) loai = Marshal.ReadInt32(f, 24); thuc = loai == 3; if (!(thuc && bit == 32) && !(loai == 1 && (bit == 16 || bit == 24 || bit == 32))) throw new Exception("dạng tiếng lạ " + loai + "/" + bit);
                Win.Loi(c.Initialize(0, phia == Win.MIC ? 0u : 0x00020000u, 10000000, 0, f, IntPtr.Zero), phia == Win.MIC ? "mở micro" : "nghe loa"); g = typeof(IAudioCaptureClient).GUID; Win.Loi(c.GetService(ref g, out o), "đọc tiếng"); doi = new DoiTan(hz); Win.Loi(c.Start(), "bắt đầu thu"); cc = (IAudioCaptureClient)o;
                Cho.Ghi((phia == Win.MIC ? "micro" : "loa") + ": " + hz + " Hz, " + kenh + " kênh, " + bit + " bit" + (id == null ? ", thiết bị mặc định" : ", đúng thiết bị Zalo dùng"));
            }
            catch { Dispose(); throw; }
            finally { if (f != IntPtr.Zero) Marshal.FreeCoTaskMem(f); Win.Tha(d); }
        }
        public void Doc()
        {
            if (cc == null) return; uint n;
            while (true)
            {
                Win.Loi(cc.GetNextPacketSize(out n), "đọc tiếng"); if (n == 0) return; IntPtr p; uint co; ulong vt, luc; int hr = cc.GetBuffer(out p, out n, out co, out vt, out luc); Win.Loi(hr, "đọc tiếng"); if (hr != 0 || n == 0) return;
                int m = (int)n, khung = kenh * bit / 8; if (mot.Length < m) mot = new float[m];
                if ((co & 2) != 0) Array.Clear(mot, 0, m); // Windows báo gói này im lặng
                else { if (tho.Length < m * khung) tho = new byte[m * khung]; Marshal.Copy(p, tho, 0, m * khung); Gop(m, khung); }
                Win.Loi(cc.ReleaseBuffer(n), "đọc tiếng");
                long gio = Win.Gio(), dau = gio - (long)(m * 10000000.0 / hz); if ((co & 4) == 0 && luc > 0 && Math.Abs((long)luc - dau) < 20000000) dau = (long)luc; ra.Clear(); doi.Them(mot, m, ra); Xep((dau - goc) * HZ / 10000000, ra);
            }
        }
        void Gop(int m, int khung)
        {
            int k = Math.Min(kenh, 2);
            for (int i = 0; i < m; i++)
            {
                float s = 0; for (int j = 0; j < k; j++) { int a = i * khung + j * bit / 8; s += thuc ? BitConverter.ToSingle(tho, a) : bit == 16 ? BitConverter.ToInt16(tho, a) / 32768f : bit == 24 ? ((tho[a] << 8 | tho[a + 1] << 16 | tho[a + 2] << 24) >> 8) / 8388608f : BitConverter.ToInt32(tho, a) / 2147483648f; }
                if (kenh >= 6) s += 1.4f * (thuc ? BitConverter.ToSingle(tho, i * khung + 2 * bit / 8) : 0); mot[i] = s / k; // loa 5.1 thì tiếng nói nằm ở kênh giữa
            }
        }
        /// Đặt gói tiếng vào đúng giờ của nó: hụt thì chèn im lặng, dư thì bỏ bớt. Loa im thì Windows không đưa gói nào, nên phải làm vậy hai bên mới khớp nhau.
        void Xep(long tu, List<short> g)
        {
            int bo = 0; if (tu > Het + LECH) Lap(tu); else if (tu < Het - LECH) bo = (int)Math.Min(g.Count, Het - tu); for (int i = bo; i < g.Count; i++) { short v = g[i]; Kho.Add(v); int a = v < 0 ? -v : v; if (a > To) To = a; } Het += g.Count - bo;
        }
        public void Lap(long toi) { for (long n = toi - Het; n > 0; n--) Kho.Add(0); if (toi > Het) Het = toi; }
        public void Dispose() { if (c != null) try { c.Stop(); } catch { } Win.Tha(cc); Win.Tha(c); cc = null; c = null; }
    }

    /* ---------- ghi một cuộc gọi ra tệp ---------- */
    class BanGhi
    {
        public const int DAU = 44, BYTE = Thu.HZ * 4; readonly Thread luong; readonly ManualResetEvent dung = new ManualResetEvent(false); readonly string f; readonly long goc = Win.Gio(); public readonly string Id = Guid.NewGuid().ToString(); public readonly DateTime Luc = DateTime.UtcNow; public volatile string MicId, LoaId, LoiMic = "", LoiLoa = ""; public string Ten = ""; public Action<BanGhi> Xong; public volatile bool Giu; long khung;
        public TimeSpan Dai { get { return TimeSpan.FromSeconds(Interlocked.Read(ref khung) / (double)Thu.HZ); } }
        public BanGhi(string mic, string loa) { MicId = mic; LoaId = loa; Directory.CreateDirectory(Cho.Tam); f = Path.Combine(Cho.Tam, Id + ".wav.dang"); luong = new Thread(Chay); luong.IsBackground = true; luong.SetApartmentState(ApartmentState.MTA); luong.Priority = ThreadPriority.AboveNormal; }
        public void Bat() { luong.Start(); }
        public void Dung() { dung.Set(); }
        public bool Doi(int ms) { return luong.Join(ms); }
        public static byte[] DauWav(long n) { byte[] h = new byte[DAU]; BinaryWriter w = new BinaryWriter(new MemoryStream(h)); w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write((uint)(36 + n)); w.Write(Encoding.ASCII.GetBytes("WAVEfmt ")); w.Write(16); w.Write((short)1); w.Write((short)2); w.Write(Thu.HZ); w.Write(BYTE); w.Write((short)4); w.Write((short)16); w.Write(Encoding.ASCII.GetBytes("data")); w.Write((uint)n); w.Flush(); return h; }
        static long Ms(DateTime d) { return (long)(d - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }
        void Phu(FileStream s) { Dictionary<string, object> d = new Dictionary<string, object>(); d["ts"] = Ms(Luc); d["ten"] = Ten; File.WriteAllText(Path.Combine(Cho.Tam, Id + ".json"), Json.Viet(d), Encoding.UTF8); }
        void Chay()
        {
            Thu mic = new Thu(Win.MIC, goc), loa = new Thu(Win.LOA, goc); IMMDeviceEnumerator e = null; long thu = 0, dauTep = 0; string ten = null, loaCu = LoaId, micCu = MicId; bool loiGhi = false;
            try
            {
                e = (IMMDeviceEnumerator)new MMDeviceEnumerator();
                using (FileStream s = new FileStream(f, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.Read, 1 << 16))
                {
                    s.Write(DauWav(0), 0, DAU); byte[] b = new byte[0];
                    while (true)
                    {
                        bool het = dung.WaitOne(20); long gio = Win.Gio();
                        if (LoaId != loaCu || MicId != micCu) { loaCu = LoaId; micCu = MicId; thu = 0; } if (gio >= thu) { thu = gio + 10000000; LoiMic = Mo(mic, e, MicId, LoiMic); LoiLoa = Mo(loa, e, LoaId, LoiLoa); } // mất thiết bị, đổi tai nghe giữa cuộc gọi thì mở lại, tiếng vẫn vào đúng giờ
                        Doc(mic); Doc(loa); long toi = (gio - goc) * Thu.HZ / 10000000 - (het ? 0 : Thu.HZ * 3 / 10); mic.Lap(toi); loa.Lap(toi); int n = Math.Min(mic.Kho.Count, loa.Kho.Count);
                        if (n > 0) { if (b.Length < n * 4) b = new byte[n * 4]; for (int i = 0; i < n; i++) { short x = mic.Kho[i], y = loa.Kho[i]; b[i * 4] = (byte)x; b[i * 4 + 1] = (byte)(x >> 8); b[i * 4 + 2] = (byte)y; b[i * 4 + 3] = (byte)(y >> 8); } mic.Kho.RemoveRange(0, n); loa.Kho.RemoveRange(0, n); s.Write(b, 0, n * 4); Interlocked.Add(ref khung, n); }
                        if (gio - dauTep > 50000000 || het) { dauTep = gio; Dau(s); if (ten != Ten) { ten = Ten; Phu(s); } } // cứ 5 giây chốt một lần, máy tắt ngang vẫn còn phần đã ghi
                        if (het || Dai.TotalHours > 4.5) break;
                    }
                }
            }
            catch (Exception x) { loiGhi = true; Cho.Ghi("ghi âm: " + x.Message); LoiMic = "Không ghi được: " + x.Message; }
            finally { mic.Dispose(); loa.Dispose(); Win.Tha(e); }
            Cho.Ghi("xong " + Id.Substring(0, 8) + ", " + (int)Dai.TotalSeconds + " giây, to nhất: micro " + mic.To + ", loa " + loa.To + (loiGhi ? ", ghi lỗi giữa chừng" : ""));
            try { Chot(f); } catch (Exception x) { Cho.Ghi("chốt tệp: " + x.Message); } if (Xong != null) Xong(this);
        }
        static void Dau(FileStream s) { long n = s.Length - DAU; s.Flush(); s.Position = 0; s.Write(DauWav(n), 0, DAU); s.Position = DAU + n; s.Flush(true); }
        static string Mo(Thu t, IMMDeviceEnumerator e, string id, string cu) { if (t.Mo && (id == null || id == t.Id)) return ""; try { t.Bat(e, id); return ""; } catch (Exception x) { string s = Dich(x); if (s != cu) Cho.Ghi(s); return s; } }
        static void Doc(Thu t) { try { t.Doc(); } catch (COMException x) { Cho.Ghi("thiết bị ngắt giữa chừng: 0x" + x.ErrorCode.ToString("X8")); t.Dispose(); } }
        static string Dich(Exception x) { COMException c = x as COMException; if (c == null) return x.Message; uint h = (uint)c.ErrorCode; return h == 0x80070005 ? "Windows đang chặn micro với ứng dụng thường. Mở Cài đặt Windows, Quyền riêng tư, Micrô, rồi bật cho ứng dụng trên máy tính." : h == 0x80070490 ? "Không tìm thấy " + (x.Message.Contains("loa") ? "loa" : "micro") : x.Message + " (0x" + h.ToString("X8") + ")"; }
        /// Tệp ghi dở thành tệp chờ gửi. Ngắn quá 3 giây thì bỏ: thường chỉ là Zalo mở micro thử.
        public static void Chot(string f)
        {
            long n = new FileInfo(f).Length - DAU; n -= n % 4; string dich = f.Substring(0, f.Length - 5); if (n < BYTE * 3) { File.Delete(f); File.Delete(Path.ChangeExtension(dich, ".json")); return; }
            using (FileStream s = new FileStream(f, FileMode.Open, FileAccess.ReadWrite)) { s.SetLength(DAU + n); s.Write(DauWav(n), 0, DAU); } File.Move(f, dich);
        }
    }

    /* ---------- nhận biết Zalo đang gọi ---------- */
    class DoGoi
    {
        static readonly string[] RIENG = new string[] { "ZaloCall", "ZaviMeet" }; // chương trình gọi của Zalo. ZaloCall chạy nền cả khi không gọi, nên phải xem nó có đang dùng micro không
        public bool Mic, Loa; public string MicId, LoaId; public HashSet<int> Pid = new HashSet<int>(); public bool CoRieng; int dem; bool chung; long mo; // chung: bản đang ghi là do Zalo.exe tự gọi; mo: lúc chương trình gọi được mở
        /// Gọi mỗi giây. Trả true khi Zalo đang trong cuộc gọi.
        public bool Xem(bool dangGhi)
        {
            Mic = Loa = CoRieng = false; mo = long.MaxValue; MicId = LoaId = null; Dictionary<int, bool> p = new Dictionary<int, bool>();
            foreach (Process q in Process.GetProcesses()) { try { string t = q.ProcessName; if (Array.Exists(RIENG, delegate(string r) { return string.Equals(r, t, StringComparison.OrdinalIgnoreCase); })) { p[q.Id] = true; CoRieng = true; mo = Math.Min(mo, q.StartTime.ToFileTimeUtc()); } else if (t.Equals("Zalo", StringComparison.OrdinalIgnoreCase)) p[q.Id] = false; } catch (InvalidOperationException) { } catch (Exception x) { if (!daBao) { daBao = true; Cho.Ghi("xem chương trình đang chạy: " + x); } } finally { q.Dispose(); } }
            Pid = new HashSet<int>(); if (p.Count == 0) { dem = 0; chung = false; return false; } bool chungMic = false, chungLoa = false; string cm = null, cl = null;
            try
            {
                Phien(Win.MIC, delegate(int pid, string id) { bool r; if (!p.TryGetValue(pid, out r)) return; if (r) { Mic = true; MicId = id; Pid.Add(pid); } else { chungMic = true; cm = id; } });
                Phien(Win.LOA, delegate(int pid, string id) { bool r; if (!p.TryGetValue(pid, out r)) return; if (r) { Loa = true; LoaId = id; Pid.Add(pid); } else { chungLoa = true; cl = id; } });
            }
            catch (Exception e) { if (!daBao) { daBao = true; Cho.Ghi("hỏi Windows ai đang dùng tiếng: " + e.Message); } }
            if (CoRieng) { foreach (KeyValuePair<int, bool> k in p) if (k.Value) Pid.Add(k.Key); if (Mic || SoMic(mo)) { Mic = true; dem = 0; chung = false; return true; } if (dangGhi && !chung) return Loa; } // tắt micro giữa cuộc gọi thì còn phía loa
            // Phòng khi Zalo đổi, gọi ngay trong Zalo.exe: vừa dùng micro vừa phát tiếng quá 3 giây. Thu tin thoại thì chỉ dùng micro.
            if (chungMic && chungLoa) dem++; else dem = 0; if (dangGhi && chung ? chungMic || chungLoa : dem >= 3) { chung = true; Mic = chungMic; Loa = chungLoa; MicId = cm; LoaId = cl; foreach (int k in p.Keys) Pid.Add(k); return true; } if (!dangGhi) chung = false; return false;
        }
        bool daBao;
        static void Phien(int phia, Action<int, string> f)
        {
            IMMDeviceEnumerator e = (IMMDeviceEnumerator)new MMDeviceEnumerator(); IMMDeviceCollection ds = null; uint n; int toi = Process.GetCurrentProcess().Id;
            try
            {
                Win.Loi(e.EnumAudioEndpoints(phia, 1, out ds), "xem thiết bị"); ds.GetCount(out n);
                for (uint i = 0; i < n; i++)
                {
                    IMMDevice d = null; object o = null; IAudioSessionEnumerator l = null; string id = null;
                    try
                    {
                        if (ds.Item(i, out d) < 0) continue; d.GetId(out id); Guid g = typeof(IAudioSessionManager2).GUID; if (d.Activate(ref g, 23, IntPtr.Zero, out o) < 0 || ((IAudioSessionManager2)o).GetSessionEnumerator(out l) < 0 || l == null) continue; int m; l.GetCount(out m);
                        for (int j = 0; j < m; j++) { object s = null; try { if (l.GetSession(j, out s) < 0) continue; IAudioSessionControl2 c = s as IAudioSessionControl2; int st; uint pid; if (c == null || c.GetState(out st) < 0 || st != 1 || c.GetProcessId(out pid) < 0 || pid == 0 || pid == toi) continue; f((int)pid, id); } finally { Win.Tha(s); } }
                    }
                    finally { Win.Tha(l); Win.Tha(o); Win.Tha(d); }
                }
            }
            finally { Win.Tha(ds); Win.Tha(e); }
        }
        /// Sổ quyền riêng tư của Windows ghi chương trình nào đang dùng micro. Máy tắt ngang thì sổ còn kẹt chữ đang dùng, nên chỉ tin dòng ghi sau lúc chương trình gọi mở (mo).
        static bool SoMic(long mo)
        {
            try
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone\NonPackaged"))
                {
                    if (k == null) return false; foreach (string s in k.GetSubKeyNames()) { string t = s.Substring(s.LastIndexOf('#') + 1); if (!Array.Exists(RIENG, delegate(string r) { return t.Equals(r + ".exe", StringComparison.OrdinalIgnoreCase); })) continue; using (RegistryKey x = k.OpenSubKey(s)) if (x != null && Convert.ToInt64(x.GetValue("LastUsedTimeStart", 0L)) >= mo && Convert.ToInt64(x.GetValue("LastUsedTimeStop", 1L)) == 0) return true; }
                }
            }
            catch { } return false;
        }
    }

    /* ---------- gửi vào app ---------- */
    class LoiMang : Exception { public readonly int St; public LoiMang(int st, string m) : base(m) { St = st; } }
    class Gui
    {
        const int KHUC = 4 << 20; public volatile CauHinh C; public volatile string Loi = "", Vua = ""; public volatile bool DangGhi, TuChoi; public Func<string> LoiGhi; readonly AutoResetEvent goi = new AutoResetEvent(false); long chao; int cham;
        public static string[] DsCho() { try { return Directory.Exists(Cho.Tam) ? Directory.GetFiles(Cho.Tam, "*.wav") : new string[0]; } catch { return new string[0]; } }
        public Gui(CauHinh c) { C = c; }
        public void Bat() { Thread t = new Thread(Chay); t.IsBackground = true; t.Start(); }
        public void Goi(bool chaoLai) { if (chaoLai) Interlocked.Exchange(ref chao, 0); cham = 0; goi.Set(); }
        static Dictionary<string, object> Xin(CauHinh c, string duong, byte[] b, int n, bool tho)
        {
            HttpWebRequest q = (HttpWebRequest)WebRequest.Create(c.U + "/api/maytinh/" + duong); q.Method = "POST"; q.ContentType = tho ? "application/octet-stream" : "application/json"; q.Headers["x-mm"] = "1"; q.Headers["authorization"] = "Bearer " + c.M; q.UserAgent = "GhiAmZalo/" + Cho.Ban; q.Timeout = 60000 + n / 20; q.ReadWriteTimeout = 120000; q.ContentLength = n; q.AllowAutoRedirect = false; q.AllowWriteStreamBuffering = false; q.ServicePoint.Expect100Continue = false;
            try { using (Stream s = q.GetRequestStream()) s.Write(b, 0, n); using (HttpWebResponse r = (HttpWebResponse)q.GetResponse()) { if ((int)r.StatusCode >= 300) throw new LoiMang((int)r.StatusCode, "Địa chỉ app đã đổi, tạo mã nối mới trong app"); return Than(r); } }
            catch (WebException e) { HttpWebResponse r = e.Response as HttpWebResponse; if (r == null) throw new LoiMang(0, "Không nối được tới app: " + e.Message.Trim()); int st = (int)r.StatusCode; string m = ""; try { m = Json.Chu(Than(r), "loi"); } catch { } r.Close(); throw new LoiMang(st, m != "" ? m : "App trả lời lỗi " + st); }
            catch (IOException e) { throw new LoiMang(0, "Đứt mạng: " + e.Message.Trim()); }
        }
        static Dictionary<string, object> Than(HttpWebResponse r) { using (StreamReader d = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) try { return Json.Doc(d.ReadToEnd()); } catch (ArgumentException) { throw new LoiMang(502, "App trả lời không đúng dạng"); } }
        static Dictionary<string, object> XinJson(CauHinh c, string duong, Dictionary<string, object> d) { byte[] b = Encoding.UTF8.GetBytes(Json.Viet(d)); return Xin(c, duong, b, b.Length, false); }
        static long Nay() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }
        public string Chao(CauHinh c) { Dictionary<string, object> d = new Dictionary<string, object>(); d["ban"] = Cho.Ban; d["dang"] = DangGhi; d["cho"] = DsCho().Length; d["loi"] = LoiGhi == null ? "" : LoiGhi(); return Json.Chu(XinJson(c, "chao", d), "ten"); }
        void Chay()
        {
            while (true)
            {
                CauHinh c = C; int nghi = 30000;
                if (c.Co && !TuChoi) try
                    {
                        if (Nay() - Interlocked.Read(ref chao) > 300000) { Interlocked.Exchange(ref chao, Nay()); try { Chao(c); } catch { Interlocked.Exchange(ref chao, Nay() - 240000); throw; } }
                        foreach (string f in DsCho()) MotBan(c, f); Loi = ""; cham = 0;
                    }
                    catch (LoiMang e) { if (Loi != e.Message) Cho.Ghi("gửi: " + e.Message + " (" + e.St + ")"); Loi = e.Message; if (e.St == 401) TuChoi = true; else nghi = Math.Min(300000, 15000 << Math.Min(cham++, 5)); }
                    catch (Exception e) { Cho.Ghi("gửi: " + e); Loi = e.Message; nghi = 60000; }
                goi.WaitOne(nghi);
            }
        }
        void MotBan(CauHinh c, string f)
        {
            string id = Path.GetFileNameWithoutExtension(f), phu = Path.ChangeExtension(f, ".json"); long size = new FileInfo(f).Length, co; string sha; Dictionary<string, object> d; try { d = Json.Doc(File.ReadAllText(phu, Encoding.UTF8)); } catch { d = new Dictionary<string, object>(); }
            long dai = (size - BanGhi.DAU) * 1000 / BanGhi.BYTE; if (Json.Chu(d, "ts") == "") d["ts"] = Nay() - (long)(DateTime.UtcNow - File.GetLastWriteTimeUtc(f)).TotalMilliseconds - dai; using (FileStream s = File.OpenRead(f)) using (SHA256 h = SHA256.Create()) sha = BitConverter.ToString(h.ComputeHash(s)).Replace("-", "").ToLowerInvariant();
            Dictionary<string, object> m = new Dictionary<string, object>(); m["id"] = id; m["ts"] = d["ts"]; m["nay"] = Nay(); m["dur"] = dai; m["size"] = size; m["sha"] = sha; m["ten"] = Json.Chu(d, "ten");
            try
            {
                Dictionary<string, object> r = XinJson(c, "mo", m); byte[] b = new byte[KHUC]; int lap = 0;
                using (FileStream s = File.OpenRead(f)) while (Json.Chu(r, "xong") != "True")
                    { co = long.Parse(Json.Chu(r, "co")); if (co < 0 || co > size || lap++ > size / KHUC * 3 + 20) throw new LoiMang(500, "App nhận mãi không xong bản ghi"); s.Position = co; int n = 0, k; while (n < KHUC && (k = s.Read(b, n, KHUC - n)) > 0) n += k; r = Xin(c, "khuc?id=" + id + "&tu=" + co, b, n, true); }
            }
            catch (LoiMang e) { if (e.St != 400 && e.St != 422) throw; Directory.CreateDirectory(Cho.Hong); File.Move(f, Path.Combine(Cho.Hong, id + ".wav")); Cho.Ghi("app không nhận " + id.Substring(0, 8) + ": " + e.Message + ", để ở " + Cho.Hong); return; }
            File.Delete(f); File.Delete(phu); Vua = "Đã gửi bản ghi " + (dai / 60000 > 0 ? dai / 60000 + " phút " : "") + dai / 1000 % 60 + " giây lúc " + DateTime.Now.ToString("HH:mm") + "."; Cho.Ghi("đã gửi " + id.Substring(0, 8) + ", " + dai / 1000 + " giây");
        }
    }

    /* ---------- biểu tượng cạnh đồng hồ và cửa sổ nhỏ ---------- */
    class CuaSo : Form
    {
        readonly NotifyIcon khay = new NotifyIcon(); readonly System.Windows.Forms.Timer nhip = new System.Windows.Forms.Timer(); readonly Label to = new Label(), nho = new Label(), nhac = new Label(); readonly TextBox ma = new TextBox(); readonly Button noi = new Button(), tay = new Button(), doiMa = new Button(); readonly CheckBox tu = new CheckBox(), cung = new CheckBox(); readonly FlowLayoutPanel oMa = new FlowLayoutPanel();
        readonly Icon cho = Hinh(false), ghi = Hinh(true); CauHinh c; readonly Gui gui; BanGhi b; bool bangTay, thoat, hienMa; readonly object khoa = new object(); volatile string loiDo = ""; long vang; HashSet<int> pidGhi = new HashSet<int>();
        const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run";
        public CuaSo(CauHinh c)
        {
            this.c = c; gui = new Gui(c); gui.LoiGhi = LoiGhi; Text = "Ghi âm Zalo"; Font = SystemFonts.MessageBoxFont; Icon = cho; FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false; StartPosition = FormStartPosition.CenterScreen; AutoSize = true; AutoSizeMode = AutoSizeMode.GrowAndShrink; Padding = new Padding(16); BackColor = Color.White; ForeColor = Color.Black;
            int w = (int)(380 * CreateGraphics().DpiX / 96); FlowLayoutPanel p = new FlowLayoutPanel(); p.FlowDirection = FlowDirection.TopDown; p.AutoSize = true; p.AutoSizeMode = AutoSizeMode.GrowAndShrink; p.WrapContents = false; p.Dock = DockStyle.Fill;
            foreach (Label l in new Label[] { to, nho, nhac }) { l.AutoSize = true; l.MaximumSize = new Size(w, 0); l.Margin = new Padding(0, 0, 0, 10); } to.Font = new Font(Font.FontFamily, Font.Size * 1.4f, FontStyle.Bold); nhac.Text = "Nói cho bên kia biết là cuộc gọi được ghi âm, và chờ họ đồng ý. Bạn tắt micro trong Zalo thì chương trình này vẫn thu tiếng của bạn.";
            oMa.FlowDirection = FlowDirection.TopDown; oMa.AutoSize = true; oMa.WrapContents = false; oMa.Margin = new Padding(0, 0, 0, 10); Label h = new Label(); h.AutoSize = true; h.MaximumSize = new Size(w, 0); h.Text = "Dán mã nối lấy trong app Một mối, mục Cài đặt, Ghi âm cuộc gọi, Thêm máy:"; ma.Width = w; ma.Margin = new Padding(0, 6, 0, 6); noi.Text = "Nối với app"; noi.AutoSize = true; noi.Click += delegate { Noi(); }; oMa.Controls.AddRange(new Control[] { h, ma, noi });
            tu.Text = "Tự ghi khi có cuộc gọi trên Zalo PC"; tu.AutoSize = true; tu.Checked = c.Tu; tu.CheckedChanged += delegate { this.c.Tu = tu.Checked; try { this.c.Luu(); } catch (Exception x) { Cho.Ghi(x.Message); } }; cung.Text = "Mở cùng Windows"; cung.AutoSize = true; cung.Checked = Run(null); cung.CheckedChanged += delegate { Run(cung.Checked); };
            FlowLayoutPanel n = new FlowLayoutPanel(); n.AutoSize = true; n.Margin = new Padding(0, 10, 0, 0); tay.AutoSize = true; tay.Click += delegate { if (b != null) Dung(true); else { bangTay = true; Bat(null, null, new HashSet<int>()); } }; doiMa.AutoSize = true; doiMa.Text = "Đổi mã nối"; doiMa.Click += delegate { hienMa = !hienMa; Ve(); }; n.Controls.AddRange(new Control[] { tay, doiMa });
            p.Controls.AddRange(new Control[] { to, nho, oMa, nhac, tu, cung, n }); Controls.Add(p);
            ContextMenuStrip m = new ContextMenuStrip(); m.Items.Add("Mở", null, delegate { Hien(); }); m.Items.Add("Xem nhật ký", null, delegate { try { Process.Start(Path.Combine(Cho.Goc, "nhat-ky.txt")); } catch { } }); m.Items.Add("Thoát", null, delegate { Thoat(); }); khay.ContextMenuStrip = m; khay.Icon = cho; khay.Text = "Ghi âm Zalo"; khay.MouseClick += delegate(object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) Hien(); }; khay.Visible = true;
            IntPtr dung = Handle; nhip.Interval = 500; nhip.Tick += delegate { Ve(); }; nhip.Start(); Ve(); gui.Bat(); Thread t = new Thread(Do); t.IsBackground = true; t.SetApartmentState(ApartmentState.MTA); t.Start();
        }
        protected override void SetVisibleCore(bool v) { base.SetVisibleCore(v && san); } bool san;
        public void Hien() { san = true; Ve(); Show(); WindowState = FormWindowState.Normal; Activate(); }
        protected override void OnFormClosing(FormClosingEventArgs e) { if (!thoat && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); } else { Dung(true); BanGhi x = b; if (x != null) x.Doi(3000); khay.Visible = false; } base.OnFormClosing(e); }
        public void Thoat() { thoat = true; Dung(true); BanGhi x = b; if (x != null) x.Doi(3000); khay.Visible = false; Application.Exit(); }
        string LoiGhi() { BanGhi x = b; string s = x != null ? (x.LoiMic + " " + x.LoiLoa).Trim() : ""; return s != "" ? s : loiDo; }
        void Bao(string t, string s) { try { BeginInvoke((MethodInvoker)delegate { khay.ShowBalloonTip(5000, t, s, ToolTipIcon.None); }); } catch { } }
        void Noi()
        {
            string s = ma.Text; noi.Enabled = false; noi.Text = "Đang nối"; ThreadPool.QueueUserWorkItem(delegate
            {
                string loi = null; CauHinh m = null; try { m = CauHinh.TuMa(s); m.Tu = c.Tu; m.Ten = gui.Chao(m); } catch (Exception e) { loi = e.Message; Cho.Ghi("nối: " + loi); }
                BeginInvoke((MethodInvoker)delegate { noi.Enabled = true; noi.Text = "Nối với app"; if (loi != null) { MessageBox.Show(this, loi, "Chưa nối được", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; } Doi(m); ma.Text = ""; if (!cung.Checked) cung.Checked = true; Ve(); });
            });
        }
        public void Doi(CauHinh m) { c = m; c.Luu(); gui.C = m; gui.TuChoi = false; gui.Loi = ""; hienMa = false; gui.Goi(true); Cho.Ghi("đã nối với " + m.U + ", tên máy " + m.Ten); }
        static bool Run(bool? dat)
        {
            try { using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RUN)) { if (dat == true) k.SetValue("GhiAmZalo", "\"" + Application.ExecutablePath + "\" /an"); else if (dat == false) k.DeleteValue("GhiAmZalo", false); return k.GetValue("GhiAmZalo") != null; } } catch { return false; }
        }
        void Ve()
        {
            BanGhi x = b; bool co = c.Co && !gui.TuChoi; string g; if (x != null) { TimeSpan d = x.Dai; g = "Đang ghi âm " + (int)d.TotalMinutes + ":" + d.Seconds.ToString("00"); } else g = !co ? "Chưa nối với app" : c.Tu ? "Đang chờ cuộc gọi Zalo" : "Đang tắt tự ghi"; Dat(to, g);
            int n = Gui.DsCho().Length; List<string> l = new List<string>(); if (gui.TuChoi) l.Add("App không nhận máy này nữa, tạo mã mới rồi dán vào đây."); else if (co) l.Add("Đã nối với app, tên máy: " + c.Ten + "."); string e = LoiGhi(); if (e != "") l.Add(e); if (n > 0) l.Add(n + " bản ghi chờ gửi" + (gui.Loi != "" ? ". " + gui.Loi : co ? ", đang gửi." : ".")); else if (gui.Loi != "" && !gui.TuChoi) l.Add(gui.Loi); if (gui.Vua != "") l.Add(gui.Vua); Dat(nho, string.Join("\r\n", l.ToArray())); nho.Visible = l.Count > 0;
            bool m = !co || hienMa; if (oMa.Visible != m || !daVe) oMa.Visible = m; doiMa.Visible = co; daVe = true; Dat(tay, x != null ? "Dừng ghi" : "Ghi ngay bằng tay"); Icon i = x != null ? ghi : cho; if (khay.Icon != i) { khay.Icon = i; Icon = i; } string k = "Ghi âm Zalo: " + g; if (khay.Text != k) khay.Text = k;
        }
        bool daVe; static void Dat(Control k, string s) { if (k.Text != s) k.Text = s; }
        void Bat(string mic, string loa, HashSet<int> pid)
        {
            lock (khoa) { if (b != null) return; try { BanGhi x = new BanGhi(mic, loa); x.Ten = Win.TenCuaSo(pid); x.Xong = Xong; b = x; pidGhi = pid; x.Bat(); } catch (Exception e) { b = null; loiDo = "Không ghi được: " + e.Message; Cho.Ghi(loiDo); return; } }
            loiDo = ""; gui.DangGhi = true; gui.Goi(true); Cho.Ghi("bắt đầu ghi" + (bangTay ? " bằng tay" : "")); Bao("Đang ghi âm cuộc gọi Zalo", "Nhớ nói cho bên kia biết là cuộc gọi được ghi âm.");
        }
        void Dung(bool nguoi) { BanGhi x = b; if (x == null) return; if (nguoi && !bangTay) x.Giu = true; x.Dung(); }
        bool boQua; // người dùng bấm dừng giữa cuộc gọi: không tự ghi lại cho tới khi cuộc gọi đó hết
        void Xong(BanGhi x) { if (x.Giu) boQua = true; lock (khoa) { if (b == x) b = null; } bangTay = false; gui.DangGhi = false; gui.Goi(true); }
        void Do()
        {
            DoGoi d = new DoGoi();
            while (!thoat)
            {
                try
                {
                    BanGhi x = b; bool goi = d.Xem(x != null && !bangTay);
                    if (x == null) { if (!goi) boQua = false; else if (c.Tu && !boQua) { vang = 0; HashSet<int> pid = d.Pid; string m = d.MicId, l = d.LoaId; Bat(m, l, pid); } }
                    else if (!bangTay)
                    {
                        if (d.MicId != null) x.MicId = d.MicId; if (d.LoaId != null) x.LoaId = d.LoaId; string t = Win.TenCuaSo(d.Pid); if (t.Length > x.Ten.Length) x.Ten = t; bool con = false; foreach (int p in d.Pid) if (pidGhi.Contains(p)) con = true;
                        if (goi && con) vang = 0; else if (vang == 0 && con) vang = Win.Gio(); else if (!con || Win.Gio() - vang >= 30000000) { vang = 0; x.Dung(); x.Doi(5000); } // chương trình gọi đã đóng thì dừng ngay
                    }
                }
                catch (Exception e) { if (loiDo != e.Message) { loiDo = e.Message; Cho.Ghi("dò cuộc gọi: " + e); } }
                BanGhi y = b; Thread.Sleep(y != null && !bangTay && y.LoaId == null ? 250 : 1000); // chưa biết Zalo phát ra loa nào thì hỏi dày hơn, để không mất tiếng lúc mới nghe máy
            }
        }
        static Icon Hinh(bool dang)
        {
            Bitmap m = new Bitmap(32, 32); using (Graphics g = Graphics.FromImage(m)) { g.SmoothingMode = SmoothingMode.AntiAlias; Color k = dang ? Color.FromArgb(214, 40, 40) : Color.FromArgb(29, 78, 216); using (SolidBrush n = new SolidBrush(k)) g.FillEllipse(n, 0, 0, 31, 31); using (Pen p = new Pen(Color.White, 2.4f)) using (SolidBrush t = new SolidBrush(Color.White)) { g.FillEllipse(t, 12, 6, 8, 8); g.FillRectangle(t, 12, 10, 8, 5); g.FillEllipse(t, 12, 11, 8, 8); g.DrawArc(p, 9, 8, 14, 14, 20, 140); g.DrawLine(p, 16, 22, 16, 26); g.DrawLine(p, 12, 26, 20, 26); } }
            return Icon.FromHandle(m.GetHicon());
        }
    }

    static class Chinh
    {
        /// Chép chính nó vào chỗ cố định, để xoá tệp trong thư mục Tải xuống thì lần sau vẫn tự mở được
        static string CaiVao() { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "GhiAmZalo", "GhiAmZalo.exe"); }
        [STAThread]
        static int Main(string[] a)
        {
            string lenh = a.Length > 0 ? a[0].ToLowerInvariant() : ""; ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; ServicePointManager.DefaultConnectionLimit = 4; Directory.CreateDirectory(Cho.Goc); string ten = "Local\\GhiAmZalo" + (Environment.GetEnvironmentVariable("GHIAM_DIR") != null ? ".thu" : ""); bool moi;
            using (EventWaitHandle hien = new EventWaitHandle(false, EventResetMode.AutoReset, ten + ".hien")) using (EventWaitHandle ra = new EventWaitHandle(false, EventResetMode.AutoReset, ten + ".thoat"))
            {
                if (lenh == "/thoat") { ra.Set(); return 0; }
                CauHinh noi = null; if (lenh == "/noi" && a.Length > 1) try { noi = CauHinh.TuMa(a[1]); noi.Ten = new Gui(noi).Chao(noi); } catch (Exception e) { Cho.Ghi("nối: " + e.Message); return 2; }
                string toi = Application.ExecutablePath, dich = CaiVao(); if (lenh != "/tai-cho" && Environment.GetEnvironmentVariable("GHIAM_DIR") == null && !string.Equals(toi, dich, StringComparison.OrdinalIgnoreCase))
                    try { ra.Set(); Directory.CreateDirectory(Path.GetDirectoryName(dich)); for (int i = 0; ; i++) try { File.Copy(toi, dich, true); break; } catch (IOException) { if (i > 20) throw; Thread.Sleep(300); ra.Set(); } ra.Reset(); if (noi != null) { noi.Luu(); TuMo(); } Process.Start(dich, noi != null ? "/an" : ""); return 0; } catch (Exception e) { Cho.Ghi("chép vào " + dich + ": " + e.Message + ", chạy tại chỗ"); ra.Reset(); }
                using (Mutex m = new Mutex(true, ten, out moi))
                {
                    if (!moi) { if (noi != null) { noi.Luu(); ra.Set(); try { if (!m.WaitOne(8000)) return 3; } catch (AbandonedMutexException) { } ra.Reset(); } else { if (lenh != "/an") hien.Set(); return 0; } }
                    try { Win.SetProcessDPIAware(); } catch { } Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Cho.Ghi("mở, bản " + Cho.Ban);
                    try { if (Directory.Exists(Cho.Tam)) foreach (string f in Directory.GetFiles(Cho.Tam, "*.wav.dang")) { Cho.Ghi("lần trước tắt ngang, giữ lại phần đã ghi"); BanGhi.Chot(f); } } catch (Exception e) { Cho.Ghi("bản ghi dở: " + e.Message); }
                    CauHinh c = CauHinh.Doc(); if (noi != null) { noi.Tu = c.Tu; noi.Luu(); c = noi; } CuaSo w = new CuaSo(c); if (lenh != "/an" && noi == null) w.Hien(); IntPtr h = w.Handle;
                    Thread t = new Thread(delegate() { while (true) { int i = WaitHandle.WaitAny(new WaitHandle[] { hien, ra }); try { if (i == 0) w.BeginInvoke((MethodInvoker)w.Hien); else { w.BeginInvoke((MethodInvoker)w.Thoat); return; } } catch { return; } } }); t.IsBackground = true; t.Start();
                    Application.Run(); Cho.Ghi("tắt"); GC.KeepAlive(m); try { m.ReleaseMutex(); } catch { }
                }
            }
            return 0;
        }
        static void TuMo() { try { using (RegistryKey k = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run")) k.SetValue("GhiAmZalo", "\"" + CaiVao() + "\" /an"); } catch (Exception e) { Cho.Ghi("mở cùng Windows: " + e.Message); } }
    }
}
