"use client";

import {
  ActivityIcon,
  BellIcon,
  CreditCardIcon,
  FilterIcon,
  LayoutDashboardIcon,
  PhoneIcon,
  ServerIcon,
  TableIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

// Owner-only navigation, separate from the chat sidebar. Some entries are pages;
// the overview entries jump to panels on the overview page.
const sections = [
  { href: "/yed/admin", icon: LayoutDashboardIcon, label: "Overview" },
  { href: "/yed/admin/accounts", icon: UsersIcon, label: "Accounts" },
  { href: "/yed/admin/operations", icon: ServerIcon, label: "Operations" },
  { href: "/yed/admin#calls", icon: PhoneIcon, label: "Calls" },
  { href: "/yed/admin#margin", icon: WalletIcon, label: "Margin" },
  { href: "/yed/admin#plans", icon: CreditCardIcon, label: "Plans" },
  { href: "/yed/admin#alerts", icon: BellIcon, label: "Alerts" },
  { href: "/yed/admin#funnel", icon: FilterIcon, label: "Funnel" },
  { href: "/yed/admin#cohorts", icon: TableIcon, label: "Cohorts" },
  { href: "/yed/admin#activity", icon: ActivityIcon, label: "Live activity" },
];

export function OwnerSidebar() {
  return (
    <Sidebar>
      <SidebarHeader className="p-3">
        <p className="px-2 text-muted-foreground text-xs uppercase tracking-widest">
          Owner
        </p>
        <p className="px-2 font-semibold text-sm">Platform</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <SidebarMenuItem key={section.label}>
                    <SidebarMenuButton asChild>
                      <Link href={section.href}>
                        <Icon />
                        {section.label}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
