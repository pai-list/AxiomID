import React from "react";
import { Check, Coins, Globe, Lock, Pickaxe, Shield, Star, Wallet, Zap } from "lucide-react";

export interface ModuleSlot {
  key: string;
  icon: React.ReactNode;
  label: string;
  matchTypes: string[];
}

export const MODULE_SLOTS: ModuleSlot[] = [
  { key: "wallet", icon: <Wallet className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "WALLET", matchTypes: ["connect_wallet", "wallet_age"] },
  { key: "kyc", icon: <Check className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "KYC", matchTypes: ["complete_kyc"] },
  { key: "payment", icon: <Coins className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "PI PAY", matchTypes: ["pi_payment"] },
  { key: "security", icon: <Shield className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "SECURITY", matchTypes: ["security_circle"] },
  { key: "lockup", icon: <Lock className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "LOCKUP", matchTypes: ["lockup_commitment"] },
  { key: "node", icon: <Zap className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "NODE", matchTypes: ["node_operation"] },
  { key: "mainnet", icon: <Globe className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "MAINNET", matchTypes: ["mainnet_migration"] },
  { key: "mining", icon: <Pickaxe className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "MINING", matchTypes: ["mining_streak"] },
  { key: "validator", icon: <Star className="w-3.5 h-3.5 text-neon-green" aria-hidden="true" />, label: "VALIDATOR", matchTypes: ["validator_service"] },
];
