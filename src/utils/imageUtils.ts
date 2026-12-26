export interface CompressedImage {
  dataUrl: string
  base64: string
  mimeType: string
}

/**
 * Resizes and compresses a mobile camera or desktop photo so it stays well within
 * localStorage limits (~5 MB) while keeping enough visual detail for Gemini inspection.
 */
export function compressImageFile(
  file: File,
  maxDimension = 960,
  quality = 0.75,
): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected image file.'))
    reader.onload = () => {
      const originalDataUrl = typeof reader.result === 'string' ? reader.result : ''
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image format. Please choose a JPG, PNG, or WebP photo.'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height / width) * maxDimension)
            width = maxDimension
          } else {
            width = Math.round((width / height) * maxDimension)
            height = maxDimension
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          const base64 = originalDataUrl.split(',')[1] ?? ''
          resolve({
            dataUrl: originalDataUrl,
            base64,
            mimeType: file.type || 'image/jpeg',
          })
          return
        }

        ctx.drawImage(img, 0, 0, width, height)
        const mimeType = 'image/jpeg'
        const dataUrl = canvas.toDataURL(mimeType, quality)
        const base64 = dataUrl.split(',')[1] ?? ''
        resolve({ dataUrl, base64, mimeType })
      }
      img.src = originalDataUrl
    }
    reader.readAsDataURL(file)
  })
}
