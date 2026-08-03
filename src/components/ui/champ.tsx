import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Champs de formulaire : une seule définition du style, pour que tous les
 * écrans partagent la même hauteur, le même focus orange et le même rythme
 * de libellé. Réutilise l'apparence posée par l'écran de connexion.
 */

const CLASSES_CONTROLE =
  "w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500 disabled:opacity-50";

function Enveloppe({
  label,
  htmlFor,
  obligatoire,
  aide,
  children,
}: {
  label: string;
  htmlFor: string;
  obligatoire?: boolean;
  aide?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-sm font-medium text-nuit-800"
      >
        {label}
        {obligatoire && <span className="ml-0.5 text-alerte-500">*</span>}
      </label>
      {children}
      {aide && <p className="mt-1 text-xs text-nuit-500">{aide}</p>}
    </div>
  );
}

type BaseProps = {
  id: string;
  label: string;
  obligatoire?: boolean;
  aide?: ReactNode;
};

export function ChampTexte({
  id,
  label,
  obligatoire,
  aide,
  className,
  ...props
}: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Enveloppe label={label} htmlFor={id} obligatoire={obligatoire} aide={aide}>
      <input
        id={id}
        name={props.name ?? id}
        required={obligatoire}
        className={cn(CLASSES_CONTROLE, "h-10", className)}
        {...props}
      />
    </Enveloppe>
  );
}

export function ChampZone({
  id,
  label,
  obligatoire,
  aide,
  className,
  rows = 3,
  ...props
}: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Enveloppe label={label} htmlFor={id} obligatoire={obligatoire} aide={aide}>
      <textarea
        id={id}
        name={props.name ?? id}
        required={obligatoire}
        rows={rows}
        className={cn(CLASSES_CONTROLE, "py-2 leading-relaxed", className)}
        {...props}
      />
    </Enveloppe>
  );
}

export function ChampSelect({
  id,
  label,
  obligatoire,
  aide,
  className,
  children,
  ...props
}: BaseProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Enveloppe label={label} htmlFor={id} obligatoire={obligatoire} aide={aide}>
      <select
        id={id}
        name={props.name ?? id}
        required={obligatoire}
        className={cn(CLASSES_CONTROLE, "h-10", className)}
        {...props}
      >
        {children}
      </select>
    </Enveloppe>
  );
}
