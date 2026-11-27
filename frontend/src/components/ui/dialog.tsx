import * as React from "react"
import * as DialogPrimitive from "@base-ui/react/dialog"
import { cn } from "@/lib/utils"

const DialogRoot = DialogPrimitive.Dialog.Root
const DialogTrigger = DialogPrimitive.Dialog.Trigger
const DialogPortal = DialogPrimitive.Dialog.Portal
const DialogClose = DialogPrimitive.Dialog.Close
const DialogTitle = DialogPrimitive.Dialog.Title
const DialogDescription = DialogPrimitive.Dialog.Description
const DialogBackdrop = DialogPrimitive.Dialog.Backdrop
const DialogViewport = DialogPrimitive.Dialog.Viewport
const DialogPopup = DialogPrimitive.Dialog.Popup

type DialogProps = React.ComponentPropsWithoutRef<typeof DialogRoot>
type DialogTriggerProps = React.ComponentPropsWithoutRef<typeof DialogTrigger>
type DialogPortalProps = React.ComponentPropsWithoutRef<typeof DialogPortal>
type DialogCloseProps = React.ComponentPropsWithoutRef<typeof DialogClose>
type DialogTitleProps = React.ComponentPropsWithoutRef<typeof DialogTitle>
type DialogDescriptionProps = React.ComponentPropsWithoutRef<typeof DialogDescription>
type DialogBackdropProps = React.ComponentPropsWithoutRef<typeof DialogBackdrop>
type DialogViewportProps = React.ComponentPropsWithoutRef<typeof DialogViewport>
type DialogPopupProps = React.ComponentPropsWithoutRef<typeof DialogPopup>

const Dialog = (props: DialogProps) => <DialogRoot {...props} />
Dialog.displayName = "Dialog"

const DialogTriggerComp = (props: DialogTriggerProps) => <DialogTrigger {...props} />
DialogTriggerComp.displayName = "DialogTrigger"

const DialogPortalComp = (props: DialogPortalProps) => <DialogPortal {...props} />
DialogPortalComp.displayName = "DialogPortal"

const DialogCloseComp = (props: DialogCloseProps) => <DialogClose {...props} />
DialogCloseComp.displayName = "DialogClose"

const DialogTitleComp = (props: DialogTitleProps) => <DialogTitle {...props} />
DialogTitleComp.displayName = "DialogTitle"

const DialogDescriptionComp = (props: DialogDescriptionProps) => (
  <DialogDescription {...props} />
)
DialogDescriptionComp.displayName = "DialogDescription"

const DialogBackdropComp = (props: DialogBackdropProps) => <DialogBackdrop {...props} />
DialogBackdropComp.displayName = "DialogBackdrop"

const DialogViewportComp = (props: DialogViewportProps) => <DialogViewport {...props} />
DialogViewportComp.displayName = "DialogViewport"

const DialogPopupComp = (props: DialogPopupProps) => <DialogPopup {...props} />
DialogPopupComp.displayName = "DialogPopup"

const DialogHeader = ({
  title,
  description,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  className?: string
}) => (
  <div className={cn("flex flex-col space-y-1.5 text-sm", className)}>
    <DialogTitleComp className="text-[13px] font-semibold leading-none text-slate-900">{title}</DialogTitleComp>
    {description ? (
      <DialogDescriptionComp className="text-[12px] text-slate-500">{description}</DialogDescriptionComp>
    ) : null}
  </div>
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <div className={cn("flex items-center gap-2", className)}>{children}</div>
)
DialogFooter.displayName = "DialogFooter"

export {
  Dialog,
  DialogTriggerComp as DialogTrigger,
  DialogPortalComp as DialogPortal,
  DialogCloseComp as DialogClose,
  DialogTitleComp as DialogTitle,
  DialogDescriptionComp as DialogDescription,
  DialogBackdropComp as DialogBackdrop,
  DialogViewportComp as DialogViewport,
  DialogPopupComp as DialogPopup,
  DialogHeader,
  DialogFooter,
}
