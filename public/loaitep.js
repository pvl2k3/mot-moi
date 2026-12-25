/* Loại tệp theo đuôi và hình tờ giấy gập góc như Zalo: PDF đỏ, Word xanh dương, Excel xanh lá, PowerPoint cam. Máy chủ cũng dùng chung bảng này. */
const NHOM = {
  pdf: 'pdf', word: 'doc docx docm rtf odt pages', excel: 'xls xlsx xlsm xlsb csv ods numbers', ppt: 'ppt pptx ppsx pps key odp', cad: 'dwg dxf dwf dwfx dwt bak rvt rfa rte skp ifc nwd nwc nwf 3dm step stp stl dgn',
  nen: 'zip rar 7z tar gz', anh: 'jpg jpeg png gif webp bmp heic heif tif tiff svg psd ai', phim: 'mp4 mov avi mkv m4v webm 3gp mp3 m4a wav aac ogg',
};
const DUOI = new Map(Object.entries(NHOM).flatMap(([k, v]) => v.split(' ').map(x => [x, k]))), CHU = { word: 'W', excel: 'X', ppt: 'P' };
const duoi = ten => /\.([a-z0-9]{1,5})\s*$/i.exec(ten || '')?.[1].toLowerCase() || '';
export const nhomTep = ten => DUOI.get(duoi(ten)) || 'khac';
/** Chữ trên hình: Word W, Excel X, PowerPoint P, còn lại là đuôi tệp. Không có đuôi thì dấu hỏi. */
export const chuTep = ten => CHU[nhomTep(ten)] || duoi(ten).toUpperCase().slice(0, 4) || '?';
export const hinhTep = (ten, k = '') => { const c = chuTep(ten); return `<i class="ft ${nhomTep(ten)}${c.length > 3 ? ' dai' : c.length === 1 ? ' mot1' : ''}${k}" aria-hidden="true">${c}</i>`; };
