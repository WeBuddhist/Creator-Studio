"use client"

import { useMutation } from "@tanstack/react-query"
import { TrashIcon } from "@phosphor-icons/react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { deletePostAction } from "@/app/studio/publish/actions"

type Props = {
  postId: string
  /** What is lost, in the creator's terms. */
  description: string
  disabled?: boolean
  onError: (message: string) => void
}

export function DeletePostButton({ postId, description, disabled, onError }: Props) {
  const remove = useMutation({
    mutationFn: async () => {
      // On success the action redirects to the list and never returns.
      const result = await deletePostAction(postId)
      if (result && !result.ok) throw new Error(result.message)
    },
    onError: (error) => onError(error.message),
  })
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" disabled={disabled || remove.isPending} />}>
        {remove.isPending ? <Spinner data-icon="inline-start" /> : <TrashIcon data-icon="inline-start" />}
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this post?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
