import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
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
import { Section, SubCard } from "../primitives"

const severity = [
  { label: "Normal", value: "normal" },
  { label: "Watch", value: "watch" },
  { label: "Critical", value: "critical" },
]

export function FormsSection() {
  return (
    <Section
      id="forms"
      kicker="07. Forms"
      title="Inputs and controls"
      lead="Forms compose Field + FieldLabel + FieldDescription. Validation sets data-invalid on the Field and aria-invalid on the control, with FieldError below."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Text fields">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="asset">Asset name</FieldLabel>
              <Input id="asset" placeholder="Excavator EX-210" />
              <FieldDescription>Use consistent labels and help text.</FieldDescription>
            </Field>
            <Field data-invalid="true">
              <FieldLabel htmlFor="asset-err">Asset name</FieldLabel>
              <Input id="asset-err" defaultValue="??" aria-invalid />
              <FieldError>Asset name is required.</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="note">Catatan periode</FieldLabel>
              <Textarea id="note" placeholder="Add operational context…" />
            </Field>
          </FieldGroup>
        </SubCard>

        <div className="flex flex-col gap-6">
          <SubCard title="Select">
            <Field>
              <FieldLabel htmlFor="severity">Severity</FieldLabel>
              <Select items={severity} defaultValue="normal">
                <SelectTrigger id="severity" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {severity.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </SubCard>

          <SubCard title="Toggles & choices">
            <FieldGroup>
              <Field orientation="horizontal">
                <Checkbox id="sop" defaultChecked />
                <FieldLabel htmlFor="sop">SOP compliance check</FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <Switch id="rt" defaultChecked />
                <FieldLabel htmlFor="rt">Realtime sync</FieldLabel>
              </Field>
              <RadioGroup defaultValue="watch">
                {severity.map((s) => (
                  <Field key={s.value} orientation="horizontal">
                    <RadioGroupItem id={`sev-${s.value}`} value={s.value} />
                    <FieldLabel htmlFor={`sev-${s.value}`}>{s.label}</FieldLabel>
                  </Field>
                ))}
              </RadioGroup>
            </FieldGroup>
          </SubCard>
        </div>

        <SubCard
          title="Input groups & labels"
          description="Input with addons; the standalone Label primitive"
          className="lg:col-span-2"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ig-search">Search assets</Label>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText>HD-</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput id="ig-search" placeholder="04" />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton>Go</InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ig-payload">Fuel cons</Label>
              <InputGroup>
                <InputGroupInput id="ig-payload" placeholder="92" />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>tonnes</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </div>
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
