/**
 * Canonical Non-Custodial Crypto Settlement Configuration
 * Supported Rails: USDT (TRC20), USDT (BEP20), USDC (Polygon)
 * Zero fiat, zero UPI, zero custodial middlemen.
 */

export interface CryptoNetwork {
  id: "trc20" | "bep20" | "polygon_usdc";
  name: string;
  asset: "USDT" | "USDC";
  fullName: string;
  address: string;
  contractAddress: string;
  contractSuffix: string;
  decimals: number;
  icon: string;
  color: string;
  bgColor: string;
  borderColor: string;
  confirmations: number;
  estimatedTime: string;
  gasFeeNote: string;
  explorerTxUrl: string;
}

const getViteEnv = (key: string): string => {
  try {
    const metaEnv = (import.meta as any)?.env;
    if (metaEnv && metaEnv[key]) return String(metaEnv[key]).trim();
  } catch {
    // Node context
  }
  if (typeof process !== "undefined" && process.env?.[key]) {
    return String(process.env[key]).trim();
  }
  return "";
};

const CANONICAL_EVM_TREASURY = "0xbe270b3c5c2fb38e14c369142e99aace7801e160";
const CANONICAL_TRC_TREASURY = "TDfzzcckJJAWmabdetzRzDtk2YYjwTrzeH";

export const USDT_NETWORKS: CryptoNetwork[] = [
  {
    id: "trc20",
    name: "USDT (TRC20)",
    asset: "USDT",
    fullName: "Tron Network (TRC20)",
    address: getViteEnv("VITE_USDT_TRC20_ADDRESS") || CANONICAL_TRC_TREASURY,
    contractAddress: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
    contractSuffix: "jLj6t",
    decimals: 6,
    icon: "TRX",
    color: "text-[#38BDF8]",
    bgColor: "bg-[#38BDF8]/10",
    borderColor: "border-[#38BDF8]/25",
    confirmations: 19,
    estimatedTime: "~45 sec",
    gasFeeNote: "Standard Tron network bandwidth / ~1 USDT",
    explorerTxUrl: "https://tronscan.org/#/transaction/",
  },
  {
    id: "bep20",
    name: "USDT (BEP20)",
    asset: "USDT",
    fullName: "BNB Smart Chain (BEP20)",
    address: getViteEnv("VITE_USDT_BEP20_ADDRESS") || CANONICAL_EVM_TREASURY,
    contractAddress: "0x55d398326f99059fF775485246999027B3197955",
    contractSuffix: "97955",
    decimals: 18,
    icon: "BSC",
    color: "text-[#D4AF37]",
    bgColor: "bg-[#D4AF37]/10",
    borderColor: "border-[#D4AF37]/25",
    confirmations: 15,
    estimatedTime: "~15 sec",
    gasFeeNote: "Low BSC gas (~$0.08 in BNB)",
    explorerTxUrl: "https://bscscan.com/tx/",
  },
  {
    id: "polygon_usdc",
    name: "USDC (Polygon)",
    asset: "USDC",
    fullName: "Polygon PoS (USDC)",
    address: getViteEnv("VITE_USDC_POLYGON_ADDRESS") || CANONICAL_EVM_TREASURY,
    contractAddress: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    contractSuffix: "c3359",
    decimals: 6,
    icon: "POL",
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500/25",
    confirmations: 32,
    estimatedTime: "~10 sec",
    gasFeeNote: "Minimal POL gas (~$0.01)",
    explorerTxUrl: "https://polygonscan.com/tx/",
  },
];

export function getNetworkById(id: string): CryptoNetwork | undefined {
  const normalized = id.toLowerCase();
  if (normalized === "trx") return USDT_NETWORKS.find((n) => n.id === "trc20");
  if (normalized === "bsc") return USDT_NETWORKS.find((n) => n.id === "bep20");
  return USDT_NETWORKS.find((n) => n.id === normalized);
}

export function verifyDepositAddress(networkId: string, address: string): boolean {
  const network = getNetworkById(networkId);
  if (!network) return false;
  return network.address.toLowerCase() === address.trim().toLowerCase();
}
