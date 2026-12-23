# Mô hình đọc chữ trong ảnh cho Một mối

Nhánh này chỉ chứa mô hình, mã nguồn ở nhánh [main](https://github.com/pvl2k3/mot-moi). Cách cài: mục "Đọc chữ trong ảnh" trong hướng dẫn ở nhánh main.

`mau-doc-anh.tgz` gồm:

- `PP-OCRv6_det_small.onnx`, `PP-OCRv6_rec_small.onnx`, `dict.txt`: [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), do [RapidOCR](https://github.com/RapidAI/RapidOCR) đổi sang ONNX, giấy phép Apache 2.0, xem `MODEL_LICENSES.md`.
- `vie.traineddata.gz`, `eng.traineddata.gz`: [Tesseract tessdata_best](https://github.com/tesseract-ocr/tessdata_best), giấy phép Apache 2.0, bản `4.0.0_best_int` lấy từ gói npm `@tesseract.js-data`.

Các tệp giữ nguyên như bản phát hành, không sửa.
