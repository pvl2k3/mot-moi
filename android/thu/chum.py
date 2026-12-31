#!/usr/bin/env python3
"""Chụm hai ngón tay trên máy ảo qua cổng gRPC 8554 (lệnh input của Android chỉ có một ngón).
Chạy: python3 chum.py <x> <y> <khoảng cách đầu> <khoảng cách cuối>, tính bằng điểm ảnh, hai ngón nằm chéo quanh (x, y)."""
import glob, os, subprocess, sys, tempfile, time
import grpc
d = tempfile.mkdtemp(); proto = glob.glob(os.environ['ANDROID_HOME'] + '/emulator/lib/emulator_controller.proto')[0]
subprocess.run([sys.executable, '-m', 'grpc_tools.protoc', '-I', os.path.dirname(proto), f'--python_out={d}', f'--grpc_python_out={d}', proto], check=True); sys.path.insert(0, d)
import emulator_controller_pb2 as p, emulator_controller_pb2_grpc as r
m = r.EmulatorControllerStub(grpc.insecure_channel('127.0.0.1:8554')); x, y, a, b = map(int, sys.argv[1:5]); N = 24
def cham(c, luc):
    k = int(c / 2 * .707); m.sendTouch(p.TouchEvent(touches=[p.Touch(x=x - k, y=y - k, identifier=1, pressure=luc), p.Touch(x=x + k, y=y + k, identifier=2, pressure=luc)]), timeout=10)
for i in range(N + 1): cham(a + (b - a) * i / N, 200); time.sleep(.03)
time.sleep(.15); cham(b, 0)
