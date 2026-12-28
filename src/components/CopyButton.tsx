import { useState } from 'react'

export interface CopyButtonProps {
  value: string
  label?: string
}

export function CopyButton({ value, label = 'Copy' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  function handleClick() {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }).catch(() => {
      // clipboard write failed — silently ignore
    })
  }

  return (
    <button
      type="button"
      box-=""
      size-="small"
      className="copy-btn"
      aria-label={copied ? 'Copied' : label}
      onClick={handleClick}
    >
      {copied ? 'Copied' : label}
    </button>
  )
}
