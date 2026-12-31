#!/usr/bin/env python3
"""Loa và micro của máy ảo Android qua cổng gRPC 8554 của chính máy ảo (emulator -grpc 8554).
Máy ảo trên máy dựng không mở được PulseAudio, nên lấy tiếng loa và đưa tiếng micro bằng đường này.
Chạy: python3 tieng.py <tệp ghi tiếng loa, PCM16 16 kHz một kênh>. Micro luôn nghe một nốt 440 Hz. Cần grpcio, grpcio-tools."""
import glob, math, os, struct, subprocess, sys, tempfile, threading, time
import grpc
d = tempfile.mkdtemp(); proto = glob.glob(os.environ['ANDROID_HOME'] + '/emulator/lib/emulator_controller.proto')[0]
subprocess.run([sys.executable, '-m', 'grpc_tools.protoc', '-I', os.path.dirname(proto), f'--python_out={d}', f'--grpc_python_out={d}', proto], check=True); sys.path.insert(0, d)
import emulator_controller_pb2 as p, emulator_controller_pb2_grpc as r
F = p.AudioFormat(samplingRate=16000, channels=p.AudioFormat.Mono, format=p.AudioFormat.AUD_FMT_S16, mode=p.AudioFormat.MODE_REAL_TIME)
def noi(): return r.EmulatorControllerStub(grpc.insecure_channel('127.0.0.1:8554'))
khoa = threading.Lock(); tep = open(sys.argv[1], 'wb', buffering=0); T0 = time.time()
def dem():
    """Máy ảo chỉ gửi tiếng khi có app đang phát. Lúc im thì tự ghi khoảng lặng, để tệp luôn chạy theo đồng hồ."""
    while True:
        time.sleep(.05)
        with khoa:
            thieu = int((time.time() - T0 - .3) * 16000) * 2 - tep.tell()
            if thieu > 0: tep.write(bytes(thieu))
def loa():
    while True:
        try:
            for k in noi().streamAudio(F):
                with khoa: tep.write(k.audio[:len(k.audio) // 2 * 2])
        except grpc.RpcError as e: print('loa:', e.code(), flush=True)
        time.sleep(.5)
def micro():
    N = [struct.pack('<320h', *(int(12000 * math.sin(2 * math.pi * 440 * (i * 320 + j) / 16000)) for j in range(320))) for i in range(50)]
    def g():
        t = time.time(); i = 0
        while True:
            yield p.AudioPacket(format=F, audio=N[i % 50]); i += 1; time.sleep(max(0, t + i * .02 - time.time()))
    while True:
        try: noi().injectAudio(g())
        except grpc.RpcError as e: print('micro:', e.code(), flush=True)
        time.sleep(.5)
from google.protobuf import empty_pb2
print('máy ảo', noi().getStatus(empty_pb2.Empty(), timeout=20).version, flush=True)
for x in (dem, micro): threading.Thread(target=x, daemon=True).start()
loa()
