import { useEffect, useRef, useState } from 'react'
import ErrorMessage from './ErrorMessage'
import api, { getApiAssetUrl, getApiError } from '../services/api'

export default function ProfileImageUpload({ filename, onUploaded }) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const previewRef = useRef('')
  const imageUrl = previewUrl || (
    filename ? getApiAssetUrl(`/api/worker/profile-image/${encodeURIComponent(filename)}`) : ''
  )

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  function chooseFile(event) {
    const selected = event.target.files?.[0] || null
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = selected ? URL.createObjectURL(selected) : ''
    setPreviewUrl(previewRef.current)
    setFile(selected)
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (!file) {
      setError('Choose a JPG, PNG, or WebP image first.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const body = new FormData()
      body.append('profileImage', file)
      const { data } = await api.post('/worker/profile-image', body)
      onUploaded(data.profileImage)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = ''
      setPreviewUrl('')
      setFile(null)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="profile-image-panel">
      <div className="profile-image-preview">
        {imageUrl
          ? <img src={imageUrl} alt="Your worker profile" />
          : <span aria-hidden="true">{'Profile'}</span>}
      </div>
      <div className="flex-grow-1">
        <h2 className="h6 fw-bold">Profile image</h2>
        <ErrorMessage message={error} />
        <div className="d-flex flex-column flex-sm-row gap-2">
          <input
            className="form-control"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={chooseFile}
            aria-label="Choose profile image"
          />
          <button
            type="button"
            onClick={handleUpload}
            className="btn btn-outline-primary flex-shrink-0"
            disabled={loading}
          >
            {loading ? 'Uploading…' : 'Upload image'}
          </button>
        </div>
        <p className="small text-secondary mt-2 mb-0">JPG, PNG, or WebP; maximum 2 MB.</p>
      </div>
    </section>
  )
}
