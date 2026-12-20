import { useId, type HTMLInputTypeAttribute } from "react"
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "cn"

type TextFieldProps<T extends FieldValues = FieldValues> = {
  control?: Control<T>
  name: Path<T>
  label: string
  placeholder?: string
  type?: HTMLInputTypeAttribute | "textarea"
  className?: string
  hiddenLabel?: boolean
}

export function TextField<T extends FieldValues = FieldValues>({
  control,
  name,
  label,
  placeholder,
  type = "text",
  className,
  hiddenLabel,
}: TextFieldProps<T>) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const props = {
          ...field,
          id,
          placeholder,
          "aria-invalid": fieldState.invalid,
          "aria-describedby": fieldState.invalid ? errorId : undefined,
          autoComplete: "off",
        }
        return (
          <Field
            className={cn("min-w-0 gap-2", className)}
            data-invalid={fieldState.invalid}
          >
            <FieldLabel
              className={hiddenLabel ? "sr-only" : undefined}
              htmlFor={id}
            >
              {label}
            </FieldLabel>
            {type === "textarea" ? (
              <Textarea {...props} />
            ) : (
              <Input {...props} type={type} className="shadow-xs" />
            )}
            {fieldState.invalid && (
              <FieldError id={errorId} errors={[fieldState.error]} />
            )}
          </Field>
        )
      }}
    />
  )
}
