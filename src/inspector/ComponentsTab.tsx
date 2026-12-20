import { useMemo } from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { ControlSize } from "@themattic/theme"
import { componentFamilyList, isComponentFamily } from "./componentFamilies"
import { ButtonsFamily } from "./families/ButtonsFamily"
import { CardsFamily } from "./families/CardsFamily"
import { InputsFamily } from "./families/InputsFamily"
import { MenusFamily } from "./families/MenusFamily"
import { SegmentedFamily } from "./families/SegmentedFamily"
import { SwitchesFamily } from "./families/SwitchesFamily"
import { familyOverrideMap } from "./summary"
import type { ComponentFamily, InspectorHelpers } from "./types"

export function ComponentsTab({
  helpers,
  themeName,
  family,
  setFamily,
  buttonSize,
  setButtonSize,
  inputKind,
  setInputKind,
  selectSize,
  setSelectSize,
  cardsShadowOpen,
  setCardsShadowOpen,
}: {
  helpers: InspectorHelpers
  themeName: string
  family: ComponentFamily
  setFamily: (next: ComponentFamily) => void
  buttonSize: ControlSize
  setButtonSize: (next: ControlSize) => void
  inputKind: "Input" | "Select"
  setInputKind: (next: "Input" | "Select") => void
  selectSize: "sm" | "default"
  setSelectSize: (next: "sm" | "default") => void
  cardsShadowOpen: boolean
  setCardsShadowOpen: (open: boolean) => void
}) {
  const { edits, mode, source } = helpers

  const overrideDots = useMemo(
    () => familyOverrideMap(edits, mode, source.dark),
    [edits, mode, source.dark]
  )

  const renderFamily = () => {
    switch (family) {
      case "buttons":
        return (
          <ButtonsFamily
            key="buttons"
            helpers={helpers}
            themeName={themeName}
            buttonSize={buttonSize}
            setButtonSize={setButtonSize}
          />
        )
      case "inputs":
        return (
          <InputsFamily
            key="inputs"
            helpers={helpers}
            themeName={themeName}
            inputKind={inputKind}
            setInputKind={setInputKind}
            selectSize={selectSize}
            setSelectSize={setSelectSize}
          />
        )
      case "cards":
        return (
          <CardsFamily
            key="cards"
            helpers={helpers}
            themeName={themeName}
            cardsShadowOpen={cardsShadowOpen}
            setCardsShadowOpen={setCardsShadowOpen}
          />
        )
      case "menus":
        return (
          <MenusFamily key="menus" helpers={helpers} themeName={themeName} />
        )
      case "segmented":
        return (
          <SegmentedFamily
            key="segmented"
            helpers={helpers}
            themeName={themeName}
          />
        )
      case "switches":
        return (
          <SwitchesFamily
            key="switches"
            helpers={helpers}
            themeName={themeName}
          />
        )
      default: {
        const _exhaustive: never = family
        return _exhaustive
      }
    }
  }

  return (
    <div>
      <div className="component-picker-bar">
        <ToggleGroup
          aria-label="Component family"
          className="component-grid"
          size="sm"
          value={[family]}
          onValueChange={([next]) => {
            if (isComponentFamily(next)) {
              setFamily(next)
            }
          }}
        >
          {componentFamilyList.map((item) => (
            <ToggleGroupItem
              key={item.id}
              value={item.id}
              className="component-pill"
            >
              <span>{item.label}</span>
              {overrideDots[item.id] && (
                <i className="override-dot" aria-label="Modified" />
              )}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {renderFamily()}
    </div>
  )
}
