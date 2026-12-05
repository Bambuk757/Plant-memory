"""Image validation and normalisation (OpenCV)."""
import cv2
import numpy as np

MAX_SIDE = 1280  # px; enough for plant analysis, keeps uploads and API calls small


class InvalidImage(ValueError):
    pass


def normalize_to_jpeg(data: bytes) -> bytes:
    """Decode the upload (this proves it is a real image), downscale it, return JPEG bytes."""
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise InvalidImage("Файл не является изображением (используйте JPEG, PNG или WebP)")
    h, w = img.shape[:2]
    scale = MAX_SIDE / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
    if not ok:
        raise InvalidImage("Не удалось обработать изображение")
    return buf.tobytes()
