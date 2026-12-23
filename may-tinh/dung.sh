#!/bin/sh
# Dựng GhiAmZalo.exe trên Linux bằng mcs của Mono. Trên Windows thì dùng csc.exe có sẵn:
#   C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /optimize+ /codepage:65001 /win32icon:ghiam.ico /out:GhiAmZalo.exe GhiAmZalo.cs
# Phải dựng theo thư viện tham chiếu của Microsoft (REF), đừng theo thư viện của Mono: Mono có thêm vài hàm mà Windows không có,
# dựng vẫn xong nhưng lên Windows thì hỏng ngầm (đã bị một lần 23/12/2026).
cd "$(dirname "$0")" || exit 1
REF="${REF:-$HOME/.cache/ghiam-ref/build/.NETFramework/v4.5}"
if [ ! -f "$REF/mscorlib.dll" ]; then
  G=$HOME/.cache/ghiam-ref; mkdir -p "$G" && curl -fsSL -o "$G/r.zip" https://api.nuget.org/v3-flatcontainer/microsoft.netframework.referenceassemblies.net45/1.0.3/microsoft.netframework.referenceassemblies.net45.1.0.3.nupkg && unzip -qo "$G/r.zip" -d "$G" || exit 1
fi
mkdir -p ../public/tai && mcs -noconfig -nostdlib -langversion:5 -platform:anycpu -target:winexe -codepage:utf8 -optimize+ -win32icon:ghiam.ico \
  -r:"$REF/mscorlib.dll" -r:"$REF/System.dll" -r:"$REF/System.Core.dll" -r:"$REF/System.Windows.Forms.dll" -r:"$REF/System.Drawing.dll" -r:"$REF/System.Web.Extensions.dll" -r:"$REF/System.Security.dll" \
  -out:../public/tai/GhiAmZalo.exe GhiAmZalo.cs && ls -l ../public/tai/GhiAmZalo.exe
