import { useId, type HTMLInputTypeAttribute } from "react"
import { Controller } from "react-hook-form"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type TextFieldProps = {
  name: string
  label: string
  placeholder?: string
  type?: HTMLInputTypeAttribute
  className?: string
  hiddenLabel?: boolean
}

export function TextField({
  name,
  label,
  placeholder,
  type = "text",
  className,
  hiddenLabel,
}: TextFieldProps) {
  const id = useId()
  return (
    <Controller
      name={name}
      render={({ field, fieldState }) => {
        const props = {
          ...field,
          id,
          placeholder,
          "aria-invalid": fieldState.invalid,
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
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )
      }}
    />
  )
}
