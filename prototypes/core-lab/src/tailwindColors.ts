import { formatHex, parse } from "culori";

export type TailwindSwatch = {
  readonly name: string;
  readonly family: string;
  readonly shade: string;
  readonly oklch: string;
  readonly hex: string;
};

export type TailwindFamily = {
  readonly name: string;
  readonly swatches: readonly TailwindSwatch[];
};

// Official Tailwind CSS v4 color tokens (from tailwindcss/theme.css).
export const tailwindFamilies: readonly TailwindFamily[] = [
  {
    "name": "Red",
    "swatches": [
      {
        "name": "red-50",
        "family": "Red",
        "shade": "50",
        "oklch": "oklch(97.1% 0.013 17.38)",
        "hex": "#fef2f2"
      },
      {
        "name": "red-100",
        "family": "Red",
        "shade": "100",
        "oklch": "oklch(93.6% 0.032 17.717)",
        "hex": "#ffe2e2"
      },
      {
        "name": "red-200",
        "family": "Red",
        "shade": "200",
        "oklch": "oklch(88.5% 0.062 18.334)",
        "hex": "#ffc9c9"
      },
      {
        "name": "red-300",
        "family": "Red",
        "shade": "300",
        "oklch": "oklch(80.8% 0.114 19.571)",
        "hex": "#ffa2a2"
      },
      {
        "name": "red-400",
        "family": "Red",
        "shade": "400",
        "oklch": "oklch(70.4% 0.191 22.216)",
        "hex": "#ff6467"
      },
      {
        "name": "red-500",
        "family": "Red",
        "shade": "500",
        "oklch": "oklch(63.7% 0.237 25.331)",
        "hex": "#fb2c36"
      },
      {
        "name": "red-600",
        "family": "Red",
        "shade": "600",
        "oklch": "oklch(57.7% 0.245 27.325)",
        "hex": "#e7000b"
      },
      {
        "name": "red-700",
        "family": "Red",
        "shade": "700",
        "oklch": "oklch(50.5% 0.213 27.518)",
        "hex": "#c10007"
      },
      {
        "name": "red-800",
        "family": "Red",
        "shade": "800",
        "oklch": "oklch(44.4% 0.177 26.899)",
        "hex": "#9f0712"
      },
      {
        "name": "red-900",
        "family": "Red",
        "shade": "900",
        "oklch": "oklch(39.6% 0.141 25.723)",
        "hex": "#82181a"
      },
      {
        "name": "red-950",
        "family": "Red",
        "shade": "950",
        "oklch": "oklch(25.8% 0.092 26.042)",
        "hex": "#460809"
      }
    ]
  },
  {
    "name": "Orange",
    "swatches": [
      {
        "name": "orange-50",
        "family": "Orange",
        "shade": "50",
        "oklch": "oklch(98% 0.016 73.684)",
        "hex": "#fff7ed"
      },
      {
        "name": "orange-100",
        "family": "Orange",
        "shade": "100",
        "oklch": "oklch(95.4% 0.038 75.164)",
        "hex": "#ffedd4"
      },
      {
        "name": "orange-200",
        "family": "Orange",
        "shade": "200",
        "oklch": "oklch(90.1% 0.076 70.697)",
        "hex": "#ffd6a7"
      },
      {
        "name": "orange-300",
        "family": "Orange",
        "shade": "300",
        "oklch": "oklch(83.7% 0.128 66.29)",
        "hex": "#ffb86a"
      },
      {
        "name": "orange-400",
        "family": "Orange",
        "shade": "400",
        "oklch": "oklch(75% 0.183 55.934)",
        "hex": "#ff8904"
      },
      {
        "name": "orange-500",
        "family": "Orange",
        "shade": "500",
        "oklch": "oklch(70.5% 0.213 47.604)",
        "hex": "#ff6900"
      },
      {
        "name": "orange-600",
        "family": "Orange",
        "shade": "600",
        "oklch": "oklch(64.6% 0.222 41.116)",
        "hex": "#f54900"
      },
      {
        "name": "orange-700",
        "family": "Orange",
        "shade": "700",
        "oklch": "oklch(55.3% 0.195 38.402)",
        "hex": "#ca3500"
      },
      {
        "name": "orange-800",
        "family": "Orange",
        "shade": "800",
        "oklch": "oklch(47% 0.157 37.304)",
        "hex": "#9f2d00"
      },
      {
        "name": "orange-900",
        "family": "Orange",
        "shade": "900",
        "oklch": "oklch(40.8% 0.123 38.172)",
        "hex": "#7e2a0c"
      },
      {
        "name": "orange-950",
        "family": "Orange",
        "shade": "950",
        "oklch": "oklch(26.6% 0.079 36.259)",
        "hex": "#441306"
      }
    ]
  },
  {
    "name": "Amber",
    "swatches": [
      {
        "name": "amber-50",
        "family": "Amber",
        "shade": "50",
        "oklch": "oklch(98.7% 0.022 95.277)",
        "hex": "#fffbeb"
      },
      {
        "name": "amber-100",
        "family": "Amber",
        "shade": "100",
        "oklch": "oklch(96.2% 0.059 95.617)",
        "hex": "#fef3c6"
      },
      {
        "name": "amber-200",
        "family": "Amber",
        "shade": "200",
        "oklch": "oklch(92.4% 0.12 95.746)",
        "hex": "#fee685"
      },
      {
        "name": "amber-300",
        "family": "Amber",
        "shade": "300",
        "oklch": "oklch(87.9% 0.169 91.605)",
        "hex": "#ffd230"
      },
      {
        "name": "amber-400",
        "family": "Amber",
        "shade": "400",
        "oklch": "oklch(82.8% 0.189 84.429)",
        "hex": "#ffb900"
      },
      {
        "name": "amber-500",
        "family": "Amber",
        "shade": "500",
        "oklch": "oklch(76.9% 0.188 70.08)",
        "hex": "#fe9a00"
      },
      {
        "name": "amber-600",
        "family": "Amber",
        "shade": "600",
        "oklch": "oklch(66.6% 0.179 58.318)",
        "hex": "#e17100"
      },
      {
        "name": "amber-700",
        "family": "Amber",
        "shade": "700",
        "oklch": "oklch(55.5% 0.163 48.998)",
        "hex": "#bb4d00"
      },
      {
        "name": "amber-800",
        "family": "Amber",
        "shade": "800",
        "oklch": "oklch(47.3% 0.137 46.201)",
        "hex": "#973c00"
      },
      {
        "name": "amber-900",
        "family": "Amber",
        "shade": "900",
        "oklch": "oklch(41.4% 0.112 45.904)",
        "hex": "#7b3306"
      },
      {
        "name": "amber-950",
        "family": "Amber",
        "shade": "950",
        "oklch": "oklch(27.9% 0.077 45.635)",
        "hex": "#461901"
      }
    ]
  },
  {
    "name": "Yellow",
    "swatches": [
      {
        "name": "yellow-50",
        "family": "Yellow",
        "shade": "50",
        "oklch": "oklch(98.7% 0.026 102.212)",
        "hex": "#fefce8"
      },
      {
        "name": "yellow-100",
        "family": "Yellow",
        "shade": "100",
        "oklch": "oklch(97.3% 0.071 103.193)",
        "hex": "#fef9c2"
      },
      {
        "name": "yellow-200",
        "family": "Yellow",
        "shade": "200",
        "oklch": "oklch(94.5% 0.129 101.54)",
        "hex": "#fff085"
      },
      {
        "name": "yellow-300",
        "family": "Yellow",
        "shade": "300",
        "oklch": "oklch(90.5% 0.182 98.111)",
        "hex": "#ffdf20"
      },
      {
        "name": "yellow-400",
        "family": "Yellow",
        "shade": "400",
        "oklch": "oklch(85.2% 0.199 91.936)",
        "hex": "#fdc700"
      },
      {
        "name": "yellow-500",
        "family": "Yellow",
        "shade": "500",
        "oklch": "oklch(79.5% 0.184 86.047)",
        "hex": "#f0b100"
      },
      {
        "name": "yellow-600",
        "family": "Yellow",
        "shade": "600",
        "oklch": "oklch(68.1% 0.162 75.834)",
        "hex": "#d08700"
      },
      {
        "name": "yellow-700",
        "family": "Yellow",
        "shade": "700",
        "oklch": "oklch(55.4% 0.135 66.442)",
        "hex": "#a65f00"
      },
      {
        "name": "yellow-800",
        "family": "Yellow",
        "shade": "800",
        "oklch": "oklch(47.6% 0.114 61.907)",
        "hex": "#894b00"
      },
      {
        "name": "yellow-900",
        "family": "Yellow",
        "shade": "900",
        "oklch": "oklch(42.1% 0.095 57.708)",
        "hex": "#733e0a"
      },
      {
        "name": "yellow-950",
        "family": "Yellow",
        "shade": "950",
        "oklch": "oklch(28.6% 0.066 53.813)",
        "hex": "#432004"
      }
    ]
  },
  {
    "name": "Lime",
    "swatches": [
      {
        "name": "lime-50",
        "family": "Lime",
        "shade": "50",
        "oklch": "oklch(98.6% 0.031 120.757)",
        "hex": "#f7fee7"
      },
      {
        "name": "lime-100",
        "family": "Lime",
        "shade": "100",
        "oklch": "oklch(96.7% 0.067 122.328)",
        "hex": "#ecfcca"
      },
      {
        "name": "lime-200",
        "family": "Lime",
        "shade": "200",
        "oklch": "oklch(93.8% 0.127 124.321)",
        "hex": "#d8f999"
      },
      {
        "name": "lime-300",
        "family": "Lime",
        "shade": "300",
        "oklch": "oklch(89.7% 0.196 126.665)",
        "hex": "#bbf451"
      },
      {
        "name": "lime-400",
        "family": "Lime",
        "shade": "400",
        "oklch": "oklch(84.1% 0.238 128.85)",
        "hex": "#9ae600"
      },
      {
        "name": "lime-500",
        "family": "Lime",
        "shade": "500",
        "oklch": "oklch(76.8% 0.233 130.85)",
        "hex": "#7ccf00"
      },
      {
        "name": "lime-600",
        "family": "Lime",
        "shade": "600",
        "oklch": "oklch(64.8% 0.2 131.684)",
        "hex": "#5ea500"
      },
      {
        "name": "lime-700",
        "family": "Lime",
        "shade": "700",
        "oklch": "oklch(53.2% 0.157 131.589)",
        "hex": "#497d00"
      },
      {
        "name": "lime-800",
        "family": "Lime",
        "shade": "800",
        "oklch": "oklch(45.3% 0.124 130.933)",
        "hex": "#3c6300"
      },
      {
        "name": "lime-900",
        "family": "Lime",
        "shade": "900",
        "oklch": "oklch(40.5% 0.101 131.063)",
        "hex": "#35530e"
      },
      {
        "name": "lime-950",
        "family": "Lime",
        "shade": "950",
        "oklch": "oklch(27.4% 0.072 132.109)",
        "hex": "#192e03"
      }
    ]
  },
  {
    "name": "Green",
    "swatches": [
      {
        "name": "green-50",
        "family": "Green",
        "shade": "50",
        "oklch": "oklch(98.2% 0.018 155.826)",
        "hex": "#f0fdf4"
      },
      {
        "name": "green-100",
        "family": "Green",
        "shade": "100",
        "oklch": "oklch(96.2% 0.044 156.743)",
        "hex": "#dcfce7"
      },
      {
        "name": "green-200",
        "family": "Green",
        "shade": "200",
        "oklch": "oklch(92.5% 0.084 155.995)",
        "hex": "#b9f8cf"
      },
      {
        "name": "green-300",
        "family": "Green",
        "shade": "300",
        "oklch": "oklch(87.1% 0.15 154.449)",
        "hex": "#7bf1a8"
      },
      {
        "name": "green-400",
        "family": "Green",
        "shade": "400",
        "oklch": "oklch(79.2% 0.209 151.711)",
        "hex": "#05df72"
      },
      {
        "name": "green-500",
        "family": "Green",
        "shade": "500",
        "oklch": "oklch(72.3% 0.219 149.579)",
        "hex": "#00c950"
      },
      {
        "name": "green-600",
        "family": "Green",
        "shade": "600",
        "oklch": "oklch(62.7% 0.194 149.214)",
        "hex": "#00a63e"
      },
      {
        "name": "green-700",
        "family": "Green",
        "shade": "700",
        "oklch": "oklch(52.7% 0.154 150.069)",
        "hex": "#008236"
      },
      {
        "name": "green-800",
        "family": "Green",
        "shade": "800",
        "oklch": "oklch(44.8% 0.119 151.328)",
        "hex": "#016630"
      },
      {
        "name": "green-900",
        "family": "Green",
        "shade": "900",
        "oklch": "oklch(39.3% 0.095 152.535)",
        "hex": "#0d542b"
      },
      {
        "name": "green-950",
        "family": "Green",
        "shade": "950",
        "oklch": "oklch(26.6% 0.065 152.934)",
        "hex": "#032e15"
      }
    ]
  },
  {
    "name": "Emerald",
    "swatches": [
      {
        "name": "emerald-50",
        "family": "Emerald",
        "shade": "50",
        "oklch": "oklch(97.9% 0.021 166.113)",
        "hex": "#ecfdf5"
      },
      {
        "name": "emerald-100",
        "family": "Emerald",
        "shade": "100",
        "oklch": "oklch(95% 0.052 163.051)",
        "hex": "#d0fae5"
      },
      {
        "name": "emerald-200",
        "family": "Emerald",
        "shade": "200",
        "oklch": "oklch(90.5% 0.093 164.15)",
        "hex": "#a4f4cf"
      },
      {
        "name": "emerald-300",
        "family": "Emerald",
        "shade": "300",
        "oklch": "oklch(84.5% 0.143 164.978)",
        "hex": "#5ee9b5"
      },
      {
        "name": "emerald-400",
        "family": "Emerald",
        "shade": "400",
        "oklch": "oklch(76.5% 0.177 163.223)",
        "hex": "#00d492"
      },
      {
        "name": "emerald-500",
        "family": "Emerald",
        "shade": "500",
        "oklch": "oklch(69.6% 0.17 162.48)",
        "hex": "#00bc7d"
      },
      {
        "name": "emerald-600",
        "family": "Emerald",
        "shade": "600",
        "oklch": "oklch(59.6% 0.145 163.225)",
        "hex": "#009966"
      },
      {
        "name": "emerald-700",
        "family": "Emerald",
        "shade": "700",
        "oklch": "oklch(50.8% 0.118 165.612)",
        "hex": "#007a55"
      },
      {
        "name": "emerald-800",
        "family": "Emerald",
        "shade": "800",
        "oklch": "oklch(43.2% 0.095 166.913)",
        "hex": "#006045"
      },
      {
        "name": "emerald-900",
        "family": "Emerald",
        "shade": "900",
        "oklch": "oklch(37.8% 0.077 168.94)",
        "hex": "#004f3b"
      },
      {
        "name": "emerald-950",
        "family": "Emerald",
        "shade": "950",
        "oklch": "oklch(26.2% 0.051 172.552)",
        "hex": "#002c22"
      }
    ]
  },
  {
    "name": "Teal",
    "swatches": [
      {
        "name": "teal-50",
        "family": "Teal",
        "shade": "50",
        "oklch": "oklch(98.4% 0.014 180.72)",
        "hex": "#f0fdfa"
      },
      {
        "name": "teal-100",
        "family": "Teal",
        "shade": "100",
        "oklch": "oklch(95.3% 0.051 180.801)",
        "hex": "#cbfbf1"
      },
      {
        "name": "teal-200",
        "family": "Teal",
        "shade": "200",
        "oklch": "oklch(91% 0.096 180.426)",
        "hex": "#96f7e4"
      },
      {
        "name": "teal-300",
        "family": "Teal",
        "shade": "300",
        "oklch": "oklch(85.5% 0.138 181.071)",
        "hex": "#46ecd5"
      },
      {
        "name": "teal-400",
        "family": "Teal",
        "shade": "400",
        "oklch": "oklch(77.7% 0.152 181.912)",
        "hex": "#00d5be"
      },
      {
        "name": "teal-500",
        "family": "Teal",
        "shade": "500",
        "oklch": "oklch(70.4% 0.14 182.503)",
        "hex": "#00bba7"
      },
      {
        "name": "teal-600",
        "family": "Teal",
        "shade": "600",
        "oklch": "oklch(60% 0.118 184.704)",
        "hex": "#009689"
      },
      {
        "name": "teal-700",
        "family": "Teal",
        "shade": "700",
        "oklch": "oklch(51.1% 0.096 186.391)",
        "hex": "#00786f"
      },
      {
        "name": "teal-800",
        "family": "Teal",
        "shade": "800",
        "oklch": "oklch(43.7% 0.078 188.216)",
        "hex": "#005f5a"
      },
      {
        "name": "teal-900",
        "family": "Teal",
        "shade": "900",
        "oklch": "oklch(38.6% 0.063 188.416)",
        "hex": "#0b4f4a"
      },
      {
        "name": "teal-950",
        "family": "Teal",
        "shade": "950",
        "oklch": "oklch(27.7% 0.046 192.524)",
        "hex": "#022f2e"
      }
    ]
  },
  {
    "name": "Cyan",
    "swatches": [
      {
        "name": "cyan-50",
        "family": "Cyan",
        "shade": "50",
        "oklch": "oklch(98.4% 0.019 200.873)",
        "hex": "#ecfeff"
      },
      {
        "name": "cyan-100",
        "family": "Cyan",
        "shade": "100",
        "oklch": "oklch(95.6% 0.045 203.388)",
        "hex": "#cefafe"
      },
      {
        "name": "cyan-200",
        "family": "Cyan",
        "shade": "200",
        "oklch": "oklch(91.7% 0.08 205.041)",
        "hex": "#a2f4fd"
      },
      {
        "name": "cyan-300",
        "family": "Cyan",
        "shade": "300",
        "oklch": "oklch(86.5% 0.127 207.078)",
        "hex": "#53eafd"
      },
      {
        "name": "cyan-400",
        "family": "Cyan",
        "shade": "400",
        "oklch": "oklch(78.9% 0.154 211.53)",
        "hex": "#00d3f2"
      },
      {
        "name": "cyan-500",
        "family": "Cyan",
        "shade": "500",
        "oklch": "oklch(71.5% 0.143 215.221)",
        "hex": "#00b8db"
      },
      {
        "name": "cyan-600",
        "family": "Cyan",
        "shade": "600",
        "oklch": "oklch(60.9% 0.126 221.723)",
        "hex": "#0092b8"
      },
      {
        "name": "cyan-700",
        "family": "Cyan",
        "shade": "700",
        "oklch": "oklch(52% 0.105 223.128)",
        "hex": "#007595"
      },
      {
        "name": "cyan-800",
        "family": "Cyan",
        "shade": "800",
        "oklch": "oklch(45% 0.085 224.283)",
        "hex": "#005f78"
      },
      {
        "name": "cyan-900",
        "family": "Cyan",
        "shade": "900",
        "oklch": "oklch(39.8% 0.07 227.392)",
        "hex": "#104e64"
      },
      {
        "name": "cyan-950",
        "family": "Cyan",
        "shade": "950",
        "oklch": "oklch(30.2% 0.056 229.695)",
        "hex": "#053345"
      }
    ]
  },
  {
    "name": "Sky",
    "swatches": [
      {
        "name": "sky-50",
        "family": "Sky",
        "shade": "50",
        "oklch": "oklch(97.7% 0.013 236.62)",
        "hex": "#f0f9ff"
      },
      {
        "name": "sky-100",
        "family": "Sky",
        "shade": "100",
        "oklch": "oklch(95.1% 0.026 236.824)",
        "hex": "#dff2fe"
      },
      {
        "name": "sky-200",
        "family": "Sky",
        "shade": "200",
        "oklch": "oklch(90.1% 0.058 230.902)",
        "hex": "#b8e6fe"
      },
      {
        "name": "sky-300",
        "family": "Sky",
        "shade": "300",
        "oklch": "oklch(82.8% 0.111 230.318)",
        "hex": "#74d4ff"
      },
      {
        "name": "sky-400",
        "family": "Sky",
        "shade": "400",
        "oklch": "oklch(74.6% 0.16 232.661)",
        "hex": "#00bcff"
      },
      {
        "name": "sky-500",
        "family": "Sky",
        "shade": "500",
        "oklch": "oklch(68.5% 0.169 237.323)",
        "hex": "#00a6f4"
      },
      {
        "name": "sky-600",
        "family": "Sky",
        "shade": "600",
        "oklch": "oklch(58.8% 0.158 241.966)",
        "hex": "#0084d1"
      },
      {
        "name": "sky-700",
        "family": "Sky",
        "shade": "700",
        "oklch": "oklch(50% 0.134 242.749)",
        "hex": "#0069a8"
      },
      {
        "name": "sky-800",
        "family": "Sky",
        "shade": "800",
        "oklch": "oklch(44.3% 0.11 240.79)",
        "hex": "#00598a"
      },
      {
        "name": "sky-900",
        "family": "Sky",
        "shade": "900",
        "oklch": "oklch(39.1% 0.09 240.876)",
        "hex": "#024a70"
      },
      {
        "name": "sky-950",
        "family": "Sky",
        "shade": "950",
        "oklch": "oklch(29.3% 0.066 243.157)",
        "hex": "#052f4a"
      }
    ]
  },
  {
    "name": "Blue",
    "swatches": [
      {
        "name": "blue-50",
        "family": "Blue",
        "shade": "50",
        "oklch": "oklch(97% 0.014 254.604)",
        "hex": "#eff6ff"
      },
      {
        "name": "blue-100",
        "family": "Blue",
        "shade": "100",
        "oklch": "oklch(93.2% 0.032 255.585)",
        "hex": "#dbeafe"
      },
      {
        "name": "blue-200",
        "family": "Blue",
        "shade": "200",
        "oklch": "oklch(88.2% 0.059 254.128)",
        "hex": "#bedbff"
      },
      {
        "name": "blue-300",
        "family": "Blue",
        "shade": "300",
        "oklch": "oklch(80.9% 0.105 251.813)",
        "hex": "#8ec5ff"
      },
      {
        "name": "blue-400",
        "family": "Blue",
        "shade": "400",
        "oklch": "oklch(70.7% 0.165 254.624)",
        "hex": "#51a2ff"
      },
      {
        "name": "blue-500",
        "family": "Blue",
        "shade": "500",
        "oklch": "oklch(62.3% 0.214 259.815)",
        "hex": "#2b7fff"
      },
      {
        "name": "blue-600",
        "family": "Blue",
        "shade": "600",
        "oklch": "oklch(54.6% 0.245 262.881)",
        "hex": "#155dfc"
      },
      {
        "name": "blue-700",
        "family": "Blue",
        "shade": "700",
        "oklch": "oklch(48.8% 0.243 264.376)",
        "hex": "#1447e6"
      },
      {
        "name": "blue-800",
        "family": "Blue",
        "shade": "800",
        "oklch": "oklch(42.4% 0.199 265.638)",
        "hex": "#193cb8"
      },
      {
        "name": "blue-900",
        "family": "Blue",
        "shade": "900",
        "oklch": "oklch(37.9% 0.146 265.522)",
        "hex": "#1c398e"
      },
      {
        "name": "blue-950",
        "family": "Blue",
        "shade": "950",
        "oklch": "oklch(28.2% 0.091 267.935)",
        "hex": "#162456"
      }
    ]
  },
  {
    "name": "Indigo",
    "swatches": [
      {
        "name": "indigo-50",
        "family": "Indigo",
        "shade": "50",
        "oklch": "oklch(96.2% 0.018 272.314)",
        "hex": "#eef2ff"
      },
      {
        "name": "indigo-100",
        "family": "Indigo",
        "shade": "100",
        "oklch": "oklch(93% 0.034 272.788)",
        "hex": "#e0e7ff"
      },
      {
        "name": "indigo-200",
        "family": "Indigo",
        "shade": "200",
        "oklch": "oklch(87% 0.065 274.039)",
        "hex": "#c6d2ff"
      },
      {
        "name": "indigo-300",
        "family": "Indigo",
        "shade": "300",
        "oklch": "oklch(78.5% 0.115 274.713)",
        "hex": "#a3b3ff"
      },
      {
        "name": "indigo-400",
        "family": "Indigo",
        "shade": "400",
        "oklch": "oklch(67.3% 0.182 276.935)",
        "hex": "#7c86ff"
      },
      {
        "name": "indigo-500",
        "family": "Indigo",
        "shade": "500",
        "oklch": "oklch(58.5% 0.233 277.117)",
        "hex": "#615fff"
      },
      {
        "name": "indigo-600",
        "family": "Indigo",
        "shade": "600",
        "oklch": "oklch(51.1% 0.262 276.966)",
        "hex": "#4f39f6"
      },
      {
        "name": "indigo-700",
        "family": "Indigo",
        "shade": "700",
        "oklch": "oklch(45.7% 0.24 277.023)",
        "hex": "#432dd7"
      },
      {
        "name": "indigo-800",
        "family": "Indigo",
        "shade": "800",
        "oklch": "oklch(39.8% 0.195 277.366)",
        "hex": "#372aac"
      },
      {
        "name": "indigo-900",
        "family": "Indigo",
        "shade": "900",
        "oklch": "oklch(35.9% 0.144 278.697)",
        "hex": "#312c85"
      },
      {
        "name": "indigo-950",
        "family": "Indigo",
        "shade": "950",
        "oklch": "oklch(25.7% 0.09 281.288)",
        "hex": "#1e1a4d"
      }
    ]
  },
  {
    "name": "Violet",
    "swatches": [
      {
        "name": "violet-50",
        "family": "Violet",
        "shade": "50",
        "oklch": "oklch(96.9% 0.016 293.756)",
        "hex": "#f5f3ff"
      },
      {
        "name": "violet-100",
        "family": "Violet",
        "shade": "100",
        "oklch": "oklch(94.3% 0.029 294.588)",
        "hex": "#ede9fe"
      },
      {
        "name": "violet-200",
        "family": "Violet",
        "shade": "200",
        "oklch": "oklch(89.4% 0.057 293.283)",
        "hex": "#ddd6ff"
      },
      {
        "name": "violet-300",
        "family": "Violet",
        "shade": "300",
        "oklch": "oklch(81.1% 0.111 293.571)",
        "hex": "#c4b4ff"
      },
      {
        "name": "violet-400",
        "family": "Violet",
        "shade": "400",
        "oklch": "oklch(70.2% 0.183 293.541)",
        "hex": "#a684ff"
      },
      {
        "name": "violet-500",
        "family": "Violet",
        "shade": "500",
        "oklch": "oklch(60.6% 0.25 292.717)",
        "hex": "#8e51ff"
      },
      {
        "name": "violet-600",
        "family": "Violet",
        "shade": "600",
        "oklch": "oklch(54.1% 0.281 293.009)",
        "hex": "#7f22fe"
      },
      {
        "name": "violet-700",
        "family": "Violet",
        "shade": "700",
        "oklch": "oklch(49.1% 0.27 292.581)",
        "hex": "#7008e7"
      },
      {
        "name": "violet-800",
        "family": "Violet",
        "shade": "800",
        "oklch": "oklch(43.2% 0.232 292.759)",
        "hex": "#5d0ec0"
      },
      {
        "name": "violet-900",
        "family": "Violet",
        "shade": "900",
        "oklch": "oklch(38% 0.189 293.745)",
        "hex": "#4d179a"
      },
      {
        "name": "violet-950",
        "family": "Violet",
        "shade": "950",
        "oklch": "oklch(28.3% 0.141 291.089)",
        "hex": "#2f0d68"
      }
    ]
  },
  {
    "name": "Purple",
    "swatches": [
      {
        "name": "purple-50",
        "family": "Purple",
        "shade": "50",
        "oklch": "oklch(97.7% 0.014 308.299)",
        "hex": "#faf5ff"
      },
      {
        "name": "purple-100",
        "family": "Purple",
        "shade": "100",
        "oklch": "oklch(94.6% 0.033 307.174)",
        "hex": "#f3e8ff"
      },
      {
        "name": "purple-200",
        "family": "Purple",
        "shade": "200",
        "oklch": "oklch(90.2% 0.063 306.703)",
        "hex": "#e9d4ff"
      },
      {
        "name": "purple-300",
        "family": "Purple",
        "shade": "300",
        "oklch": "oklch(82.7% 0.119 306.383)",
        "hex": "#dab2ff"
      },
      {
        "name": "purple-400",
        "family": "Purple",
        "shade": "400",
        "oklch": "oklch(71.4% 0.203 305.504)",
        "hex": "#c27aff"
      },
      {
        "name": "purple-500",
        "family": "Purple",
        "shade": "500",
        "oklch": "oklch(62.7% 0.265 303.9)",
        "hex": "#ad46ff"
      },
      {
        "name": "purple-600",
        "family": "Purple",
        "shade": "600",
        "oklch": "oklch(55.8% 0.288 302.321)",
        "hex": "#9810fa"
      },
      {
        "name": "purple-700",
        "family": "Purple",
        "shade": "700",
        "oklch": "oklch(49.6% 0.265 301.924)",
        "hex": "#8200db"
      },
      {
        "name": "purple-800",
        "family": "Purple",
        "shade": "800",
        "oklch": "oklch(43.8% 0.218 303.724)",
        "hex": "#6e11b0"
      },
      {
        "name": "purple-900",
        "family": "Purple",
        "shade": "900",
        "oklch": "oklch(38.1% 0.176 304.987)",
        "hex": "#59168b"
      },
      {
        "name": "purple-950",
        "family": "Purple",
        "shade": "950",
        "oklch": "oklch(29.1% 0.149 302.717)",
        "hex": "#3c0366"
      }
    ]
  },
  {
    "name": "Fuchsia",
    "swatches": [
      {
        "name": "fuchsia-50",
        "family": "Fuchsia",
        "shade": "50",
        "oklch": "oklch(97.7% 0.017 320.058)",
        "hex": "#fdf4ff"
      },
      {
        "name": "fuchsia-100",
        "family": "Fuchsia",
        "shade": "100",
        "oklch": "oklch(95.2% 0.037 318.852)",
        "hex": "#fae8ff"
      },
      {
        "name": "fuchsia-200",
        "family": "Fuchsia",
        "shade": "200",
        "oklch": "oklch(90.3% 0.076 319.62)",
        "hex": "#f6cfff"
      },
      {
        "name": "fuchsia-300",
        "family": "Fuchsia",
        "shade": "300",
        "oklch": "oklch(83.3% 0.145 321.434)",
        "hex": "#f4a8ff"
      },
      {
        "name": "fuchsia-400",
        "family": "Fuchsia",
        "shade": "400",
        "oklch": "oklch(74% 0.238 322.16)",
        "hex": "#ed6aff"
      },
      {
        "name": "fuchsia-500",
        "family": "Fuchsia",
        "shade": "500",
        "oklch": "oklch(66.7% 0.295 322.15)",
        "hex": "#e12afb"
      },
      {
        "name": "fuchsia-600",
        "family": "Fuchsia",
        "shade": "600",
        "oklch": "oklch(59.1% 0.293 322.896)",
        "hex": "#c800de"
      },
      {
        "name": "fuchsia-700",
        "family": "Fuchsia",
        "shade": "700",
        "oklch": "oklch(51.8% 0.253 323.949)",
        "hex": "#a800b7"
      },
      {
        "name": "fuchsia-800",
        "family": "Fuchsia",
        "shade": "800",
        "oklch": "oklch(45.2% 0.211 324.591)",
        "hex": "#8a0194"
      },
      {
        "name": "fuchsia-900",
        "family": "Fuchsia",
        "shade": "900",
        "oklch": "oklch(40.1% 0.17 325.612)",
        "hex": "#721378"
      },
      {
        "name": "fuchsia-950",
        "family": "Fuchsia",
        "shade": "950",
        "oklch": "oklch(29.3% 0.136 325.661)",
        "hex": "#4b004f"
      }
    ]
  },
  {
    "name": "Pink",
    "swatches": [
      {
        "name": "pink-50",
        "family": "Pink",
        "shade": "50",
        "oklch": "oklch(97.1% 0.014 343.198)",
        "hex": "#fdf2f8"
      },
      {
        "name": "pink-100",
        "family": "Pink",
        "shade": "100",
        "oklch": "oklch(94.8% 0.028 342.258)",
        "hex": "#fce7f3"
      },
      {
        "name": "pink-200",
        "family": "Pink",
        "shade": "200",
        "oklch": "oklch(89.9% 0.061 343.231)",
        "hex": "#fccee8"
      },
      {
        "name": "pink-300",
        "family": "Pink",
        "shade": "300",
        "oklch": "oklch(82.3% 0.12 346.018)",
        "hex": "#fda5d5"
      },
      {
        "name": "pink-400",
        "family": "Pink",
        "shade": "400",
        "oklch": "oklch(71.8% 0.202 349.761)",
        "hex": "#fb64b6"
      },
      {
        "name": "pink-500",
        "family": "Pink",
        "shade": "500",
        "oklch": "oklch(65.6% 0.241 354.308)",
        "hex": "#f6339a"
      },
      {
        "name": "pink-600",
        "family": "Pink",
        "shade": "600",
        "oklch": "oklch(59.2% 0.249 0.584)",
        "hex": "#e60076"
      },
      {
        "name": "pink-700",
        "family": "Pink",
        "shade": "700",
        "oklch": "oklch(52.5% 0.223 3.958)",
        "hex": "#c6005c"
      },
      {
        "name": "pink-800",
        "family": "Pink",
        "shade": "800",
        "oklch": "oklch(45.9% 0.187 3.815)",
        "hex": "#a3004c"
      },
      {
        "name": "pink-900",
        "family": "Pink",
        "shade": "900",
        "oklch": "oklch(40.8% 0.153 2.432)",
        "hex": "#861043"
      },
      {
        "name": "pink-950",
        "family": "Pink",
        "shade": "950",
        "oklch": "oklch(28.4% 0.109 3.907)",
        "hex": "#510424"
      }
    ]
  },
  {
    "name": "Rose",
    "swatches": [
      {
        "name": "rose-50",
        "family": "Rose",
        "shade": "50",
        "oklch": "oklch(96.9% 0.015 12.422)",
        "hex": "#fff1f2"
      },
      {
        "name": "rose-100",
        "family": "Rose",
        "shade": "100",
        "oklch": "oklch(94.1% 0.03 12.58)",
        "hex": "#ffe4e6"
      },
      {
        "name": "rose-200",
        "family": "Rose",
        "shade": "200",
        "oklch": "oklch(89.2% 0.058 10.001)",
        "hex": "#ffccd3"
      },
      {
        "name": "rose-300",
        "family": "Rose",
        "shade": "300",
        "oklch": "oklch(81% 0.117 11.638)",
        "hex": "#ffa1ad"
      },
      {
        "name": "rose-400",
        "family": "Rose",
        "shade": "400",
        "oklch": "oklch(71.2% 0.194 13.428)",
        "hex": "#ff637e"
      },
      {
        "name": "rose-500",
        "family": "Rose",
        "shade": "500",
        "oklch": "oklch(64.5% 0.246 16.439)",
        "hex": "#ff2056"
      },
      {
        "name": "rose-600",
        "family": "Rose",
        "shade": "600",
        "oklch": "oklch(58.6% 0.253 17.585)",
        "hex": "#ec003f"
      },
      {
        "name": "rose-700",
        "family": "Rose",
        "shade": "700",
        "oklch": "oklch(51.4% 0.222 16.935)",
        "hex": "#c70036"
      },
      {
        "name": "rose-800",
        "family": "Rose",
        "shade": "800",
        "oklch": "oklch(45.5% 0.188 13.697)",
        "hex": "#a50036"
      },
      {
        "name": "rose-900",
        "family": "Rose",
        "shade": "900",
        "oklch": "oklch(41% 0.159 10.272)",
        "hex": "#8b0836"
      },
      {
        "name": "rose-950",
        "family": "Rose",
        "shade": "950",
        "oklch": "oklch(27.1% 0.105 12.094)",
        "hex": "#4d0218"
      }
    ]
  },
  {
    "name": "Slate",
    "swatches": [
      {
        "name": "slate-50",
        "family": "Slate",
        "shade": "50",
        "oklch": "oklch(98.4% 0.003 247.858)",
        "hex": "#f8fafc"
      },
      {
        "name": "slate-100",
        "family": "Slate",
        "shade": "100",
        "oklch": "oklch(96.8% 0.007 247.896)",
        "hex": "#f1f5f9"
      },
      {
        "name": "slate-200",
        "family": "Slate",
        "shade": "200",
        "oklch": "oklch(92.9% 0.013 255.508)",
        "hex": "#e2e8f0"
      },
      {
        "name": "slate-300",
        "family": "Slate",
        "shade": "300",
        "oklch": "oklch(86.9% 0.022 252.894)",
        "hex": "#cad5e2"
      },
      {
        "name": "slate-400",
        "family": "Slate",
        "shade": "400",
        "oklch": "oklch(70.4% 0.04 256.788)",
        "hex": "#90a1b9"
      },
      {
        "name": "slate-500",
        "family": "Slate",
        "shade": "500",
        "oklch": "oklch(55.4% 0.046 257.417)",
        "hex": "#62748e"
      },
      {
        "name": "slate-600",
        "family": "Slate",
        "shade": "600",
        "oklch": "oklch(44.6% 0.043 257.281)",
        "hex": "#45556c"
      },
      {
        "name": "slate-700",
        "family": "Slate",
        "shade": "700",
        "oklch": "oklch(37.2% 0.044 257.287)",
        "hex": "#314158"
      },
      {
        "name": "slate-800",
        "family": "Slate",
        "shade": "800",
        "oklch": "oklch(27.9% 0.041 260.031)",
        "hex": "#1d293d"
      },
      {
        "name": "slate-900",
        "family": "Slate",
        "shade": "900",
        "oklch": "oklch(20.8% 0.042 265.755)",
        "hex": "#0f172b"
      },
      {
        "name": "slate-950",
        "family": "Slate",
        "shade": "950",
        "oklch": "oklch(12.9% 0.042 264.695)",
        "hex": "#020618"
      }
    ]
  },
  {
    "name": "Gray",
    "swatches": [
      {
        "name": "gray-50",
        "family": "Gray",
        "shade": "50",
        "oklch": "oklch(98.5% 0.002 247.839)",
        "hex": "#f9fafb"
      },
      {
        "name": "gray-100",
        "family": "Gray",
        "shade": "100",
        "oklch": "oklch(96.7% 0.003 264.542)",
        "hex": "#f3f4f6"
      },
      {
        "name": "gray-200",
        "family": "Gray",
        "shade": "200",
        "oklch": "oklch(92.8% 0.006 264.531)",
        "hex": "#e5e7eb"
      },
      {
        "name": "gray-300",
        "family": "Gray",
        "shade": "300",
        "oklch": "oklch(87.2% 0.01 258.338)",
        "hex": "#d1d5dc"
      },
      {
        "name": "gray-400",
        "family": "Gray",
        "shade": "400",
        "oklch": "oklch(70.7% 0.022 261.325)",
        "hex": "#99a1af"
      },
      {
        "name": "gray-500",
        "family": "Gray",
        "shade": "500",
        "oklch": "oklch(55.1% 0.027 264.364)",
        "hex": "#6a7282"
      },
      {
        "name": "gray-600",
        "family": "Gray",
        "shade": "600",
        "oklch": "oklch(44.6% 0.03 256.802)",
        "hex": "#4a5565"
      },
      {
        "name": "gray-700",
        "family": "Gray",
        "shade": "700",
        "oklch": "oklch(37.3% 0.034 259.733)",
        "hex": "#364153"
      },
      {
        "name": "gray-800",
        "family": "Gray",
        "shade": "800",
        "oklch": "oklch(27.8% 0.033 256.848)",
        "hex": "#1e2939"
      },
      {
        "name": "gray-900",
        "family": "Gray",
        "shade": "900",
        "oklch": "oklch(21% 0.034 264.665)",
        "hex": "#101828"
      },
      {
        "name": "gray-950",
        "family": "Gray",
        "shade": "950",
        "oklch": "oklch(13% 0.028 261.692)",
        "hex": "#030712"
      }
    ]
  },
  {
    "name": "Zinc",
    "swatches": [
      {
        "name": "zinc-50",
        "family": "Zinc",
        "shade": "50",
        "oklch": "oklch(98.5% 0 none)",
        "hex": "#fafafa"
      },
      {
        "name": "zinc-100",
        "family": "Zinc",
        "shade": "100",
        "oklch": "oklch(96.7% 0.001 286.375)",
        "hex": "#f4f4f5"
      },
      {
        "name": "zinc-200",
        "family": "Zinc",
        "shade": "200",
        "oklch": "oklch(92% 0.004 286.32)",
        "hex": "#e4e4e7"
      },
      {
        "name": "zinc-300",
        "family": "Zinc",
        "shade": "300",
        "oklch": "oklch(87.1% 0.006 286.286)",
        "hex": "#d4d4d8"
      },
      {
        "name": "zinc-400",
        "family": "Zinc",
        "shade": "400",
        "oklch": "oklch(70.5% 0.015 286.067)",
        "hex": "#9f9fa9"
      },
      {
        "name": "zinc-500",
        "family": "Zinc",
        "shade": "500",
        "oklch": "oklch(55.2% 0.016 285.938)",
        "hex": "#71717b"
      },
      {
        "name": "zinc-600",
        "family": "Zinc",
        "shade": "600",
        "oklch": "oklch(44.2% 0.017 285.786)",
        "hex": "#52525c"
      },
      {
        "name": "zinc-700",
        "family": "Zinc",
        "shade": "700",
        "oklch": "oklch(37% 0.013 285.805)",
        "hex": "#3f3f46"
      },
      {
        "name": "zinc-800",
        "family": "Zinc",
        "shade": "800",
        "oklch": "oklch(27.4% 0.006 286.033)",
        "hex": "#27272a"
      },
      {
        "name": "zinc-900",
        "family": "Zinc",
        "shade": "900",
        "oklch": "oklch(21% 0.006 285.885)",
        "hex": "#18181b"
      },
      {
        "name": "zinc-950",
        "family": "Zinc",
        "shade": "950",
        "oklch": "oklch(14.1% 0.005 285.823)",
        "hex": "#09090b"
      }
    ]
  },
  {
    "name": "Neutral",
    "swatches": [
      {
        "name": "neutral-50",
        "family": "Neutral",
        "shade": "50",
        "oklch": "oklch(98.5% 0 none)",
        "hex": "#fafafa"
      },
      {
        "name": "neutral-100",
        "family": "Neutral",
        "shade": "100",
        "oklch": "oklch(97% 0 none)",
        "hex": "#f5f5f5"
      },
      {
        "name": "neutral-200",
        "family": "Neutral",
        "shade": "200",
        "oklch": "oklch(92.2% 0 none)",
        "hex": "#e5e5e5"
      },
      {
        "name": "neutral-300",
        "family": "Neutral",
        "shade": "300",
        "oklch": "oklch(87% 0 none)",
        "hex": "#d4d4d4"
      },
      {
        "name": "neutral-400",
        "family": "Neutral",
        "shade": "400",
        "oklch": "oklch(70.8% 0 none)",
        "hex": "#a1a1a1"
      },
      {
        "name": "neutral-500",
        "family": "Neutral",
        "shade": "500",
        "oklch": "oklch(55.6% 0 none)",
        "hex": "#737373"
      },
      {
        "name": "neutral-600",
        "family": "Neutral",
        "shade": "600",
        "oklch": "oklch(43.9% 0 none)",
        "hex": "#525252"
      },
      {
        "name": "neutral-700",
        "family": "Neutral",
        "shade": "700",
        "oklch": "oklch(37.1% 0 none)",
        "hex": "#404040"
      },
      {
        "name": "neutral-800",
        "family": "Neutral",
        "shade": "800",
        "oklch": "oklch(26.9% 0 none)",
        "hex": "#262626"
      },
      {
        "name": "neutral-900",
        "family": "Neutral",
        "shade": "900",
        "oklch": "oklch(20.5% 0 none)",
        "hex": "#171717"
      },
      {
        "name": "neutral-950",
        "family": "Neutral",
        "shade": "950",
        "oklch": "oklch(14.5% 0 none)",
        "hex": "#0a0a0a"
      }
    ]
  },
  {
    "name": "Stone",
    "swatches": [
      {
        "name": "stone-50",
        "family": "Stone",
        "shade": "50",
        "oklch": "oklch(98.5% 0.001 106.423)",
        "hex": "#fafaf9"
      },
      {
        "name": "stone-100",
        "family": "Stone",
        "shade": "100",
        "oklch": "oklch(97% 0.001 106.424)",
        "hex": "#f5f5f4"
      },
      {
        "name": "stone-200",
        "family": "Stone",
        "shade": "200",
        "oklch": "oklch(92.3% 0.003 48.717)",
        "hex": "#e7e5e4"
      },
      {
        "name": "stone-300",
        "family": "Stone",
        "shade": "300",
        "oklch": "oklch(86.9% 0.005 56.366)",
        "hex": "#d6d3d1"
      },
      {
        "name": "stone-400",
        "family": "Stone",
        "shade": "400",
        "oklch": "oklch(70.9% 0.01 56.259)",
        "hex": "#a6a09b"
      },
      {
        "name": "stone-500",
        "family": "Stone",
        "shade": "500",
        "oklch": "oklch(55.3% 0.013 58.071)",
        "hex": "#79716b"
      },
      {
        "name": "stone-600",
        "family": "Stone",
        "shade": "600",
        "oklch": "oklch(44.4% 0.011 73.639)",
        "hex": "#57534d"
      },
      {
        "name": "stone-700",
        "family": "Stone",
        "shade": "700",
        "oklch": "oklch(37.4% 0.01 67.558)",
        "hex": "#44403b"
      },
      {
        "name": "stone-800",
        "family": "Stone",
        "shade": "800",
        "oklch": "oklch(26.8% 0.007 34.298)",
        "hex": "#292524"
      },
      {
        "name": "stone-900",
        "family": "Stone",
        "shade": "900",
        "oklch": "oklch(21.6% 0.006 56.043)",
        "hex": "#1c1917"
      },
      {
        "name": "stone-950",
        "family": "Stone",
        "shade": "950",
        "oklch": "oklch(14.7% 0.004 49.25)",
        "hex": "#0c0a09"
      }
    ]
  },
  {
    "name": "Mauve",
    "swatches": [
      {
        "name": "mauve-50",
        "family": "Mauve",
        "shade": "50",
        "oklch": "oklch(98.5% 0 none)",
        "hex": "#fafafa"
      },
      {
        "name": "mauve-100",
        "family": "Mauve",
        "shade": "100",
        "oklch": "oklch(96% 0.003 325.6)",
        "hex": "#f3f1f3"
      },
      {
        "name": "mauve-200",
        "family": "Mauve",
        "shade": "200",
        "oklch": "oklch(92.2% 0.005 325.62)",
        "hex": "#e7e4e7"
      },
      {
        "name": "mauve-300",
        "family": "Mauve",
        "shade": "300",
        "oklch": "oklch(86.5% 0.012 325.68)",
        "hex": "#d7d0d7"
      },
      {
        "name": "mauve-400",
        "family": "Mauve",
        "shade": "400",
        "oklch": "oklch(71.1% 0.019 323.02)",
        "hex": "#a89ea9"
      },
      {
        "name": "mauve-500",
        "family": "Mauve",
        "shade": "500",
        "oklch": "oklch(54.2% 0.034 322.5)",
        "hex": "#79697b"
      },
      {
        "name": "mauve-600",
        "family": "Mauve",
        "shade": "600",
        "oklch": "oklch(43.5% 0.029 321.78)",
        "hex": "#594c5b"
      },
      {
        "name": "mauve-700",
        "family": "Mauve",
        "shade": "700",
        "oklch": "oklch(36.4% 0.029 323.89)",
        "hex": "#463947"
      },
      {
        "name": "mauve-800",
        "family": "Mauve",
        "shade": "800",
        "oklch": "oklch(26.3% 0.024 320.12)",
        "hex": "#2a212c"
      },
      {
        "name": "mauve-900",
        "family": "Mauve",
        "shade": "900",
        "oklch": "oklch(21.2% 0.019 322.12)",
        "hex": "#1d161e"
      },
      {
        "name": "mauve-950",
        "family": "Mauve",
        "shade": "950",
        "oklch": "oklch(14.5% 0.008 326)",
        "hex": "#0c090c"
      }
    ]
  },
  {
    "name": "Olive",
    "swatches": [
      {
        "name": "olive-50",
        "family": "Olive",
        "shade": "50",
        "oklch": "oklch(98.8% 0.003 106.5)",
        "hex": "#fbfbf9"
      },
      {
        "name": "olive-100",
        "family": "Olive",
        "shade": "100",
        "oklch": "oklch(96.6% 0.005 106.5)",
        "hex": "#f4f4f0"
      },
      {
        "name": "olive-200",
        "family": "Olive",
        "shade": "200",
        "oklch": "oklch(93% 0.007 106.5)",
        "hex": "#e8e8e3"
      },
      {
        "name": "olive-300",
        "family": "Olive",
        "shade": "300",
        "oklch": "oklch(88% 0.011 106.6)",
        "hex": "#d8d8d0"
      },
      {
        "name": "olive-400",
        "family": "Olive",
        "shade": "400",
        "oklch": "oklch(73.7% 0.021 106.9)",
        "hex": "#abab9c"
      },
      {
        "name": "olive-500",
        "family": "Olive",
        "shade": "500",
        "oklch": "oklch(58% 0.031 107.3)",
        "hex": "#7c7c67"
      },
      {
        "name": "olive-600",
        "family": "Olive",
        "shade": "600",
        "oklch": "oklch(46.6% 0.025 107.3)",
        "hex": "#5b5b4b"
      },
      {
        "name": "olive-700",
        "family": "Olive",
        "shade": "700",
        "oklch": "oklch(39.4% 0.023 107.4)",
        "hex": "#474739"
      },
      {
        "name": "olive-800",
        "family": "Olive",
        "shade": "800",
        "oklch": "oklch(28.6% 0.016 107.4)",
        "hex": "#2b2b22"
      },
      {
        "name": "olive-900",
        "family": "Olive",
        "shade": "900",
        "oklch": "oklch(22.8% 0.013 107.4)",
        "hex": "#1d1d16"
      },
      {
        "name": "olive-950",
        "family": "Olive",
        "shade": "950",
        "oklch": "oklch(15.3% 0.006 107.1)",
        "hex": "#0c0c09"
      }
    ]
  },
  {
    "name": "Mist",
    "swatches": [
      {
        "name": "mist-50",
        "family": "Mist",
        "shade": "50",
        "oklch": "oklch(98.7% 0.002 197.1)",
        "hex": "#f9fbfb"
      },
      {
        "name": "mist-100",
        "family": "Mist",
        "shade": "100",
        "oklch": "oklch(96.3% 0.002 197.1)",
        "hex": "#f1f3f3"
      },
      {
        "name": "mist-200",
        "family": "Mist",
        "shade": "200",
        "oklch": "oklch(92.5% 0.005 214.3)",
        "hex": "#e3e7e8"
      },
      {
        "name": "mist-300",
        "family": "Mist",
        "shade": "300",
        "oklch": "oklch(87.2% 0.007 219.6)",
        "hex": "#d0d6d8"
      },
      {
        "name": "mist-400",
        "family": "Mist",
        "shade": "400",
        "oklch": "oklch(72.3% 0.014 214.4)",
        "hex": "#9ca8ab"
      },
      {
        "name": "mist-500",
        "family": "Mist",
        "shade": "500",
        "oklch": "oklch(56% 0.021 213.5)",
        "hex": "#67787c"
      },
      {
        "name": "mist-600",
        "family": "Mist",
        "shade": "600",
        "oklch": "oklch(45% 0.017 213.2)",
        "hex": "#4b585b"
      },
      {
        "name": "mist-700",
        "family": "Mist",
        "shade": "700",
        "oklch": "oklch(37.8% 0.015 216)",
        "hex": "#394447"
      },
      {
        "name": "mist-800",
        "family": "Mist",
        "shade": "800",
        "oklch": "oklch(27.5% 0.011 216.9)",
        "hex": "#22292b"
      },
      {
        "name": "mist-900",
        "family": "Mist",
        "shade": "900",
        "oklch": "oklch(21.8% 0.008 223.9)",
        "hex": "#161b1d"
      },
      {
        "name": "mist-950",
        "family": "Mist",
        "shade": "950",
        "oklch": "oklch(14.8% 0.004 228.8)",
        "hex": "#090b0c"
      }
    ]
  },
  {
    "name": "Taupe",
    "swatches": [
      {
        "name": "taupe-50",
        "family": "Taupe",
        "shade": "50",
        "oklch": "oklch(98.6% 0.002 67.8)",
        "hex": "#fbfaf9"
      },
      {
        "name": "taupe-100",
        "family": "Taupe",
        "shade": "100",
        "oklch": "oklch(96% 0.002 17.2)",
        "hex": "#f3f1f1"
      },
      {
        "name": "taupe-200",
        "family": "Taupe",
        "shade": "200",
        "oklch": "oklch(92.2% 0.005 34.3)",
        "hex": "#e8e4e3"
      },
      {
        "name": "taupe-300",
        "family": "Taupe",
        "shade": "300",
        "oklch": "oklch(86.8% 0.007 39.5)",
        "hex": "#d8d2d0"
      },
      {
        "name": "taupe-400",
        "family": "Taupe",
        "shade": "400",
        "oklch": "oklch(71.4% 0.014 41.2)",
        "hex": "#aba09c"
      },
      {
        "name": "taupe-500",
        "family": "Taupe",
        "shade": "500",
        "oklch": "oklch(54.7% 0.021 43.1)",
        "hex": "#7c6d67"
      },
      {
        "name": "taupe-600",
        "family": "Taupe",
        "shade": "600",
        "oklch": "oklch(43.8% 0.017 39.3)",
        "hex": "#5b4f4b"
      },
      {
        "name": "taupe-700",
        "family": "Taupe",
        "shade": "700",
        "oklch": "oklch(36.7% 0.016 35.7)",
        "hex": "#473c39"
      },
      {
        "name": "taupe-800",
        "family": "Taupe",
        "shade": "800",
        "oklch": "oklch(26.8% 0.011 36.5)",
        "hex": "#2b2422"
      },
      {
        "name": "taupe-900",
        "family": "Taupe",
        "shade": "900",
        "oklch": "oklch(21.4% 0.009 43.1)",
        "hex": "#1d1816"
      },
      {
        "name": "taupe-950",
        "family": "Taupe",
        "shade": "950",
        "oklch": "oklch(14.7% 0.004 49.3)",
        "hex": "#0c0a09"
      }
    ]
  },
  {
    "name": "Base",
    "swatches": [
      {
        "name": "white",
        "family": "Base",
        "shade": "",
        "oklch": "#ffffff",
        "hex": "#ffffff"
      },
      {
        "name": "black",
        "family": "Base",
        "shade": "",
        "oklch": "#000000",
        "hex": "#000000"
      }
    ]
  }
] as const;

export const tailwindSwatches: readonly TailwindSwatch[] =
  tailwindFamilies.flatMap((f) => f.swatches);

const swatchByHex = new Map<string, TailwindSwatch>();
for (const swatch of tailwindSwatches) {
  if (!swatchByHex.has(swatch.hex)) swatchByHex.set(swatch.hex, swatch);
}

export function findTailwindMatch(
  cssColor: string | undefined,
): TailwindSwatch | undefined {
  if (!cssColor) return undefined;
  const parsed = parse(cssColor.trim());
  if (!parsed || (parsed.alpha ?? 1) < 0.999) return undefined;
  const normalized = formatHex(parsed);
  return normalized ? swatchByHex.get(normalized.toLowerCase()) : undefined;
}
