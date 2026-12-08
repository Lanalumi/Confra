"use client";

import React from "react";

interface CardProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export function Card({ children, onClick, className = "" }: CardProps) {
  const isClickable = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-all ${
        isClickable
          ? "cursor-pointer hover:border-indigo-400 hover:shadow-md active:scale-[0.99]"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
