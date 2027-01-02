import { LoaderCircle, Save, UserCircle2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { getFriendlyAuthError, getUserInitials, getUserProfile, useAuth } from '../contexts/auth'
import { GMC_DEPARTMENTS } from '../data/hazardLibrary'
import { FeedbackNotice } from './UiStates'

interface ProfileModalProps {
  onClose: () => void
}

export function ProfileModal({ onClose }: ProfileModalProps) {
  const { user, updateProfile } = useAuth()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const initialProfile = getUserProfile(user)

  const [firstName, setFirstName] = useState(initialProfile.firstName)
  const [lastName, setLastName] = useState(initialProfile.lastName)
  const [jobTitle, setJobTitle] = useState(initialProfile.jobTitle)
  const [department, setDepartment] = useState(initialProfile.department || GMC_DEPARTMENTS[0])
  const [employeeId, setEmployeeId] = useState(initialProfile.employeeId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSaved(false)

    if (!firstName.trim()) {
      setError('Enter your first name.')
      return
    }

    setSaving(true)
    try {
      await updateProfile({
        firstName,
        lastName,
        jobTitle,
        department,
        employeeId,
      })
      setSaved(true)
      window.setTimeout(() => {
        onClose()
      }, 600)
    } catch (caught) {
      setError(getFriendlyAuthError(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="profile-modal-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !saving) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gmc-navy text-sm font-bold text-white">
            {user ? getUserInitials(user) : <UserCircle2 className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <h2 id="profile-modal-title" className="text-base font-bold text-slate-900">
              Your Profile
            </h2>
            <p className="truncate text-xs text-slate-500">{user?.email ?? 'Signed-in user'}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          aria-label="Close profile popup"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 p-5">
        {error ? <FeedbackNotice kind="error" title="Could not save profile">{error}</FeedbackNotice> : null}
        {saved ? <FeedbackNotice kind="success" title="Profile saved" /> : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">First Name *</span>
            <input
              type="text"
              autoFocus
              required
              maxLength={40}
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value)
                setError(null)
              }}
              placeholder="e.g. Kwame"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Last Name</span>
            <input
              type="text"
              maxLength={40}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder="e.g. Mensah"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Role / Job Title</span>
          <input
            type="text"
            maxLength={60}
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            placeholder="e.g. Safety Officer, Shift Supervisor"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Department</span>
            <select
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
            >
              {GMC_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Employee ID</span>
            <input
              type="text"
              maxLength={24}
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              placeholder="e.g. GMC-402"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
            />
          </label>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Your first name appears in the top bar and your details stay synced to your SafeStart AI account.
        </p>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gmc-navy px-5 text-sm font-bold text-white hover:bg-gmc-navy-dark disabled:opacity-60"
          >
            {saving ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
