import { useMemo } from "react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import { componentFamilyList, isComponentFamily } from "./componentFamilies"
import { ButtonsFamily } from "./families/ButtonsFamily"
import { CardsFamily } from "./families/CardsFamily"
import { InputsFamily } from "./families/InputsFamily"
import { MenusFamily } from "./families/MenusFamily"
import { SegmentedFamily } from "./families/SegmentedFamily"
import { SwitchesFamily } from "./families/SwitchesFamily"
import { familyOverrideMap } from "./summary"
import type { InspectorHelpers } from "./types"
import "./components-tab.css"

export function ComponentsTab({
  helpers,
  themeName,
}: {
  helpers: InspectorHelpers
  themeName: string
}) {
  const { edits, mode, source } = helpers
  const navigation = useWorkspaceNavigation()
  const { family, buttonSize, inputKind, selectSize, cardsShadowOpen } =
    useWorkspaceSelector(
      navigation,
      (s) => ({
        family: s.componentFamily,
        buttonSize: s.buttonSize,
        inputKind: s.inputKind,
        selectSize: s.selectSize,
        cardsShadowOpen: s.cardsShadowOpen,
      }),
      shallowEqual
    )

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
            setButtonSize={navigation.setButtonSize}
          />
        )
      case "inputs":
        return (
          <InputsFamily
            key="inputs"
            helpers={helpers}
            themeName={themeName}
            inputKind={inputKind}
            setInputKind={navigation.setInputKind}
            selectSize={selectSize}
            setSelectSize={navigation.setSelectSize}
          />
        )
      case "cards":
        return (
          <CardsFamily
            key="cards"
            helpers={helpers}
            themeName={themeName}
            cardsShadowOpen={cardsShadowOpen}
            setCardsShadowOpen={navigation.setCardsShadowOpen}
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
              navigation.setComponentFamily(next)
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
