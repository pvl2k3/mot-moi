//go:build gia

package main

import (
	"bytes"
	"hash/fnv"
	"image"
	"image/color"
	"image/png"
)

func vePNG(ten string) []byte {
	h := fnv.New32a()
	_, _ = h.Write([]byte(ten))
	s := h.Sum32()
	im := image.NewRGBA(image.Rect(0, 0, 320, 200))
	for y := range 200 {
		for x := range 320 {
			im.Set(x, y, color.RGBA{uint8(90 + (s>>16)%130 + uint32(y)/8), uint8(90 + (s>>8)%130), uint8(90 + s%130 + uint32(x)/12), 255})
		}
	}
	var b bytes.Buffer
	_ = png.Encode(&b, im)
	return b.Bytes()
}
