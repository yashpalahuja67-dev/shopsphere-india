'use client';

import { useState, useRef } from 'react';
import { UploadCloud, Loader2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface ImageUploaderProps {
  onUploaded: (url: string) => void;
  folder?: 'products' | 'categories' | 'banners';
}

export function ImageUploader({ onUploaded, folder = 'products' }: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUrl, setLastUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', folder);

      const res = await apiFetch<{ url: string; key: string; bucket: string }>('/api/uploads/direct', {
        method: 'POST',
        body: formData,
      });
      setLastUrl(res.url);
      onUploaded(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed (ensure S3 / MinIO is running)');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
        className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors ${
          dragOver
            ? 'border-[#ff9900] bg-amber-50'
            : 'border-gray-300 hover:border-[#007185] bg-gray-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-2 text-[#007185]">
            <Loader2 className="w-7 h-7 animate-spin" />
            <p className="text-xs font-medium">Uploading to Amazon S3 / MinIO...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-gray-600">
            <UploadCloud className="w-7 h-7 text-[#007185]" />
            <p className="text-sm font-medium">Click or drop an image to upload to S3</p>
            <p className="text-xs text-gray-400">PNG, JPG, WebP, GIF, AVIF (max 8 MB)</p>
          </div>
        )}
      </div>

      {lastUrl && !error && (
        <p className="mt-2 text-xs text-emerald-700 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Uploaded successfully to S3
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
