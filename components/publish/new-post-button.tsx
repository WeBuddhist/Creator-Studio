"use client"

import { useFormStatus } from "react-dom"
import { PlusIcon } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { createDraftAction } from "@/app/studio/publish/actions"

/* A form, not a link: opening the composer makes a draft, and a page load
   must never write. */
export function NewPostButton() {
  return (
    <form action={createDraftAction}>
      <SubmitButton />
    </form>
  )
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
      New post
    </Button>
  )
}
