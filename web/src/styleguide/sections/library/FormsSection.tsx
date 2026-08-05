import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const FIELD_PROPS: PropSpec[] = [
  { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"' },
  { name: "data-invalid", type: "boolean" },
]

const INPUT_PROPS: PropSpec[] = [
  { name: "type", type: "string", default: '"text"' },
  { name: "aria-invalid", type: "boolean" },
  { name: "disabled", type: "boolean", default: "false" },
]

const SELECT_PROPS: PropSpec[] = [
  { name: "items", type: "{ label: string; value: string }[]" },
  { name: "defaultValue", type: "string" },
  { name: "onValueChange", type: "(value: string) => void" },
]

const TOGGLE_PROPS: PropSpec[] = [
  { name: "checked", type: "boolean" },
  { name: "defaultChecked", type: "boolean", default: "false" },
  { name: "onCheckedChange", type: "(checked: boolean) => void" },
]

const RADIO_PROPS: PropSpec[] = [
  { name: "value", type: "string" },
  { name: "defaultValue", type: "string" },
  { name: "onValueChange", type: "(value: string) => void" },
]

const GROUP_PROPS: PropSpec[] = [
  { name: "align", type: '"inline-start" | "inline-end"', default: '"inline-start"' },
]

const AKTIVITAS = [
  { label: "Loading", value: "loading" },
  { label: "Hauling", value: "hauling" },
  { label: "Supporting", value: "supporting" },
  { label: "Dewatering", value: "dewatering" },
]

export function FormsSection() {
  const { entries } = useCopy().sections["input-forms"]
  const labels = useEntryLabels()

  return (
    <DocSection id="input-forms" group="input">
      <div className="flex flex-col gap-6">
        <ComponentEntry
          name="Field"
          purpose={entries.Field}
          importPath="@/components/ui/field"
          props={FIELD_PROPS}
          labels={labels}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="unit">Nama unit</FieldLabel>
              <Input id="unit" placeholder="Excavator EX-210" />
              <FieldDescription>Pakai penamaan yang sama dengan data referensi.</FieldDescription>
            </Field>
            <Field data-invalid="true">
              <FieldLabel htmlFor="unit-err">Nama unit</FieldLabel>
              <Input id="unit-err" defaultValue="??" aria-invalid />
              <FieldError>Nama unit wajib diisi.</FieldError>
            </Field>
          </FieldGroup>
        </ComponentEntry>

        <div className="grid gap-6 lg:grid-cols-2">
          <ComponentEntry
            name="Input"
            purpose={entries.Input}
            importPath="@/components/ui/input"
            props={INPUT_PROPS}
            labels={labels}
          >
            <Input placeholder="109.565217" />
            <Input disabled placeholder="Terkunci" />
          </ComponentEntry>

          <ComponentEntry
            name="Textarea"
            purpose={entries.Textarea}
            importPath="@/components/ui/textarea"
            labels={labels}
          >
            <Textarea placeholder="Catatan periode" />
          </ComponentEntry>

          <ComponentEntry
            name="Select"
            purpose={entries.Select}
            importPath="@/components/ui/select"
            props={SELECT_PROPS}
            labels={labels}
          >
            <Select items={AKTIVITAS} defaultValue="hauling">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {AKTIVITAS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </ComponentEntry>

          <ComponentEntry
            name="Checkbox"
            purpose={entries.Checkbox}
            importPath="@/components/ui/checkbox"
            props={TOGGLE_PROPS}
            labels={labels}
          >
            <Field orientation="horizontal">
              <Checkbox id="spo" defaultChecked />
              <FieldLabel htmlFor="spo">Ikutkan pemeriksaan SPO</FieldLabel>
            </Field>
          </ComponentEntry>

          <ComponentEntry
            name="Switch"
            purpose={entries.Switch}
            importPath="@/components/ui/switch"
            props={TOGGLE_PROPS}
            labels={labels}
          >
            <Specimen label="state">
              <Field orientation="horizontal">
                <Switch id="sync" defaultChecked />
                <FieldLabel htmlFor="sync">Aktif</FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <Switch id="sync-off" />
                <FieldLabel htmlFor="sync-off">Nonaktif</FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <Switch id="sync-disabled" disabled />
                <FieldLabel htmlFor="sync-disabled">Disabled</FieldLabel>
              </Field>
            </Specimen>
          </ComponentEntry>

          <ComponentEntry
            name="RadioGroup"
            purpose={entries.RadioGroup}
            importPath="@/components/ui/radio-group"
            props={RADIO_PROPS}
            labels={labels}
          >
            <RadioGroup defaultValue="hauling">
              {AKTIVITAS.slice(0, 3).map((item) => (
                <Field key={item.value} orientation="horizontal">
                  <RadioGroupItem id={`act-${item.value}`} value={item.value} />
                  <FieldLabel htmlFor={`act-${item.value}`}>{item.label}</FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </ComponentEntry>
        </div>

        <ComponentEntry
          name="InputGroup"
          purpose={entries.InputGroup}
          importPath="@/components/ui/input-group"
          props={GROUP_PROPS}
          labels={labels}
        >
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>HD-</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput placeholder="04" />
              <InputGroupAddon align="inline-end">
                <InputGroupButton>Cari</InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <InputGroup>
              <InputGroupInput placeholder="0.7028" />
              <InputGroupAddon align="inline-end">
                <InputGroupText>L/BCM</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
