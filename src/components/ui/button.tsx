import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[13px] font-normal transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-30 cursor-pointer uppercase tracking-tight",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-[#151515] hover:bg-primary-hover",
        outline:
          "bg-transparent text-text-primary border border-border-strong hover:border-text-primary hover:bg-surface-raised",
        ghost:
          "text-text-secondary hover:text-text-primary hover:bg-surface-raised",
        destructive:
          "bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20",
        bone:
          "bg-primary text-[#151515] hover:bg-primary-hover shadow-none",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-4 text-[11px]",
        icon: "h-10 w-10",
        lg: "h-[64px] px-9 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
