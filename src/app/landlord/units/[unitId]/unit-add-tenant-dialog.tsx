'use client'

import { useState } from 'react'
import { createTenantAccount } from '@/app/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'

interface Unit {
  id: string
  label: string
  monthly_rent: number
  status: string
}

export function UnitAddTenantDialog({ unit }: { unit: Unit }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    fd.set('unit_id', unit.id)

    const result = await createTenantAccount(fd)
    setLoading(false)

    if ('error' in result) {
      toast.error(result.error)
    } else {
      toast.success('Tenant account created!')
      setOpen(false)
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4 mr-2" />
        Add Tenant
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Tenant — {unit.label}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Full name *</Label>
                <Input name="full_name" placeholder="Jane Doe" required />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Email *</Label>
                <Input name="email" type="email" placeholder="jane@example.com" required />
                <p className="text-xs text-slate-400">The tenant will use &quot;Forgot Password&quot; to set their own password.</p>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Phone</Label>
                <Input name="phone" type="tel" placeholder="+1 555 000 0000" />
              </div>
            </div>

            <div className="border-t pt-3 space-y-3">
              <p className="text-sm font-semibold text-slate-700">Lease Details</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Move-in date *</Label>
                  <Input name="move_in_date" type="date" required />
                  <p className="text-xs text-slate-400">Rent due day = move-in day</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Lease end date</Label>
                  <Input name="lease_end" type="date" />
                  <p className="text-xs text-slate-400">Leave blank for M2M</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Monthly rent (RWF) *</Label>
                  <MoneyInput
                    component={Input}
                    name="monthly_rent"
                    placeholder="e.g. 1,000,000"
                    defaultValue={unit.monthly_rent}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Security deposit (RWF)</Label>
                  <MoneyInput component={Input} name="deposit_amount" placeholder="e.g. 500,000" defaultValue="0" />
                </div>
              </div>
              <label className="flex items-start gap-3 min-h-11 cursor-pointer">
                <input type="checkbox" name="paid_at_move_in" value="1" defaultChecked className="h-5 w-5 mt-0.5 shrink-0" />
                <span className="text-sm text-slate-700">
                  First month&apos;s rent and deposit already received
                  <span className="block text-xs text-slate-400">Tenants pay the first month and the deposit on entry, so this is ticked. Untick only if they have not paid yet.</span>
                </span>
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating…' : 'Create Tenant Account'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
