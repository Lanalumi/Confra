import Link from "next/link";
import { Card } from "@/components/ui";

interface MenuOption {
  title: string;
  description: string;
  href: string;
  icon: string;
  accentColor: string;
}

const MENU_OPTIONS: MenuOption[] = [
  {
    title: "Cardápio",
    description:
      "Planeje as refeições de Sexta, Sábado e Domingo com os ingredientes.",
    href: "/cardapio",
    icon: "🍽️",
    accentColor: "bg-orange-50 text-orange-600",
  },
  {
    title: "Estadia",
    description:
      "Controle quem participa em cada dia, horários e quem vai dormir.",
    href: "/estadia",
    icon: "🏠",
    accentColor: "bg-blue-50 text-blue-600",
  },
  {
    title: "Mercado",
    description:
      "Acompanhe a lista de compras, itens no carrinho e quem está buscando.",
    href: "/mercado",
    icon: "🛒",
    accentColor: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Itens / Ingredientes",
    description:
      "Cadastre e gerencie quantidades, preços e status de todos os itens.",
    href: "/itens",
    icon: "📦",
    accentColor: "bg-amber-50 text-amber-600",
  },
  {
    title: "Caronas",
    description:
      "Organize carros, vagas disponíveis, horários e passageiros por dia.",
    href: "/caronas",
    icon: "🚗",
    accentColor: "bg-purple-50 text-purple-600",
  },
  {
    title: "Financeiro",
    description:
      "Visualize o resumo de custos de estadia, mercado e itens comprados.",
    href: "/financeiro",
    icon: "💰",
    accentColor: "bg-indigo-50 text-indigo-600",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            Organizador do Evento
          </h1>
          <p className="text-sm text-gray-600 sm:text-base">
            Selecione uma área abaixo para gerenciar refeições, participantes,
            compras, caronas e custos.
          </p>
        </header>

        <section
          aria-label="Menu principal"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {MENU_OPTIONS.map((option) => (
            <Link
              key={option.href}
              href={option.href}
              className="group block focus:outline-none"
            >
              <Card className="flex h-full flex-col justify-between group-hover:border-indigo-400 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-indigo-500">
                <div className="space-y-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${option.accentColor}`}
                  >
                    {option.icon}
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-gray-900 transition-colors group-hover:text-indigo-600">
                      {option.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-gray-600">
                      {option.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4 text-xs font-medium text-indigo-600">
                  <span>Acessar</span>
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
