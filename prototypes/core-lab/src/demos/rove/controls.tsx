import { useId, type ReactNode } from "react";
import {
  useController,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import type { Rove } from "./model";
import type { RovePage } from "../../demoRoutes";

export type ScreenProps = { s: Rove; page: RovePage; detail: string };
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  multi = false,
  placeholder,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  multi?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const { field, fieldState } = useController({ control, name });
  const Component = multi ? Textarea : Input;
  return (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Component
        {...field}
        id={id}
        placeholder={placeholder}
        aria-invalid={fieldState.invalid}
        aria-describedby={fieldState.invalid ? id + "-error" : undefined}
      />
      <FieldError id={id + "-error"} errors={[fieldState.error]} />
    </Field>
  );
}
export function Modal({
  title,
  description,
  close,
  children,
}: {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Nothing({ children }: { children: ReactNode }) {
  return (
    <Empty>
      <EmptyTitle>{children}</EmptyTitle>
    </Empty>
  );
}
