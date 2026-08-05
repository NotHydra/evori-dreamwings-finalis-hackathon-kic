/** Icon compatibility shim: HugeIcons behind lucide-react's API */
import {
  Activity01Icon,
  Alert02Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp01Icon,
  ArrowUp02Icon,
  BotIcon,
  Camera01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CctvIcon,
  ChartDownIcon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CloudRainIcon,
  ComputerIcon,
  Copy01Icon,
  CpuIcon,
  DashboardSquare01Icon,
  DatabaseIcon,
  Delete02Icon,
  Download01Icon,
  DropletsIcon,
  EyeIcon,
  FileCodeIcon,
  FileSpreadsheetIcon,
  FilterHorizontalIcon,
  FuelIcon,
  GaugeIcon,
  GitCompareArrowsIcon,
  HelpCircleIcon,
  Idea01Icon,
  InboxIcon,
  InformationCircleIcon,
  Layers01Icon,
  Link01Icon,
  Loading03Icon,
  Location01Icon,
  LockIcon,
  Login01Icon,
  Logout01Icon,
  MapPinIcon,
  MapsIcon,
  Maximize01Icon,
  MinusSignCircleIcon,
  MinusSignIcon,
  Moon02Icon,
  MoreHorizontalIcon as MoreHorizontalIconBase,
  MountainIcon,
  Notification02Icon,
  PaintBoardIcon,
  PanelLeftIcon as PanelLeftIconBase,
  PauseIcon,
  PencilEdit01Icon,
  PlayIcon,
  PlusSignIcon,
  Radar01Icon,
  RefreshIcon,
  RotateLeft01Icon,
  Route01Icon,
  Satellite01Icon,
  Search01Icon,
  SearchRemoveIcon,
  Sent02Icon,
  Settings01Icon,
  Shield01Icon,
  SlidersHorizontalIcon,
  SparklesIcon,
  StarIcon,
  Sun03Icon,
  Target02Icon,
  Tick02Icon,
  Timer01Icon,
  TranslateIcon,
  TruckIcon,
  UnfoldMoreIcon,
  Upload01Icon,
  UserIcon,
  WeightScaleIcon,
} from "@hugeicons/core-free-icons"
import type { HugeiconsIconProps } from "@hugeicons/react"
import { HugeiconsIcon } from "@hugeicons/react"

export type IconProps = Omit<HugeiconsIconProps, "icon">
export type LucideIcon = (props: IconProps) => React.ReactElement

// HugeIcons strokes default to 1.5; lucide used 2
function make(icon: HugeiconsIconProps["icon"]): LucideIcon {
  return (props: IconProps) => <HugeiconsIcon icon={icon} strokeWidth={2} {...props} />
}

export const ArrowDown = make(ArrowDown02Icon)
export const ArrowUp = make(ArrowUp02Icon)
export const ArrowRight = make(ArrowRight02Icon)
export const ChevronDown = make(ArrowDown01Icon)
export const ChevronUp = make(ArrowUp01Icon)
export const ChevronRight = make(ArrowRight01Icon)
export const ChevronDownIcon = make(ArrowDown01Icon)
export const ChevronUpIcon = make(ArrowUp01Icon)
export const ChevronLeftIcon = make(ArrowLeft01Icon)
export const ChevronRightIcon = make(ArrowRight01Icon)
export const ChevronsUpDown = make(UnfoldMoreIcon)

export const AlertTriangle = make(Alert02Icon)
export const TriangleAlert = make(Alert02Icon)
export const CircleAlert = make(AlertCircleIcon)
export const Info = make(InformationCircleIcon)
export const CircleHelp = make(HelpCircleIcon)
export const CircleCheck = make(CheckmarkCircle02Icon)
export const ShieldAlert = make(Shield01Icon)
export const ShieldCheck = make(CheckmarkBadge01Icon)
export const Check = make(Tick02Icon)
export const CheckIcon = make(Tick02Icon)
export const X = make(Cancel01Icon)
export const XIcon = make(Cancel01Icon)
export const Ban = make(CancelCircleIcon)
export const MinusCircle = make(MinusSignCircleIcon)
export const Minus = make(MinusSignIcon)
export const Plus = make(PlusSignIcon)
export const MoreHorizontalIcon = make(MoreHorizontalIconBase)

export const LayoutDashboard = make(DashboardSquare01Icon)
export const Truck = make(TruckIcon)
export const Map = make(MapsIcon)
export const MapPin = make(MapPinIcon)
export const Locate = make(Location01Icon)
export const Scale = make(WeightScaleIcon)
export const CloudRain = make(CloudRainIcon)
export const Droplets = make(DropletsIcon)
export const Lightbulb = make(Idea01Icon)
export const GitCompareArrows = make(GitCompareArrowsIcon)
export const Bot = make(BotIcon)
export const Mountain = make(MountainIcon)
export const Fuel = make(FuelIcon)
export const Route = make(Route01Icon)
export const Gauge = make(GaugeIcon)
export const Cpu = make(CpuIcon)
export const Activity = make(Activity01Icon)
export const Camera = make(Camera01Icon)
export const Cctv = make(CctvIcon)
export const Satellite = make(Satellite01Icon)
export const Radar = make(Radar01Icon)
export const Crosshair = make(Target02Icon)
export const Play = make(PlayIcon)
export const Pause = make(PauseIcon)
export const TrendingDown = make(ChartDownIcon)
export const Star = make(StarIcon)
export const Database = make(DatabaseIcon)
export const Eye = make(EyeIcon)
export const Lock = make(LockIcon)
export const PencilLine = make(PencilEdit01Icon)
export const Timer = make(Timer01Icon)
export const Clock = make(Clock01Icon)
export const Bell = make(Notification02Icon)
export const Sparkles = make(SparklesIcon)
export const Languages = make(TranslateIcon)

export const Download = make(Download01Icon)
export const Upload = make(Upload01Icon)
export const SlidersHorizontal = make(SlidersHorizontalIcon)
export const ListFilter = make(FilterHorizontalIcon)
export const Settings = make(Settings01Icon)
export const Search = make(Search01Icon)
export const SearchX = make(SearchRemoveIcon)
export const RefreshCw = make(RefreshIcon)
export const RotateCcw = make(RotateLeft01Icon)
export const Maximize = make(Maximize01Icon)
export const Loader2 = make(Loading03Icon)
export const LoaderCircle = make(Loading03Icon)
export const Send = make(Sent02Icon)
export const Trash2 = make(Delete02Icon)
export const Inbox = make(InboxIcon)
export const FileSpreadsheet = make(FileSpreadsheetIcon)
export const FileJson = make(FileCodeIcon)
export const Palette = make(PaintBoardIcon)
export const PanelLeftIcon = make(PanelLeftIconBase)
export const Copy = make(Copy01Icon)
export const Link = make(Link01Icon)
export const Layers = make(Layers01Icon)

export const User = make(UserIcon)
export const LogOut = make(Logout01Icon)
export const LogIn = make(Login01Icon)
export const Moon = make(Moon02Icon)
export const Sun = make(Sun03Icon)
export const Monitor = make(ComputerIcon)
