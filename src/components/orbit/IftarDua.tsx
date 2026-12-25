import { SourceLine } from "@/components/orbit/primitives";
import { pronunciationShown, showEnglishMeanings } from "@/lib/i18n";
import { IFTAR_DUA } from "@/lib/orbit/pronunciation";

/** The duʿāʾ of breaking the fast, with its source. */
export function IftarDua() {
  return (
    <>
      <p dir="rtl" lang="ar" className="mt-1.5 font-arabic text-[1.375rem] leading-[1.9]">
        {IFTAR_DUA.arabic}
      </p>
      {pronunciationShown() ? <p className="mt-1 text-[0.9375rem] leading-relaxed italic">{IFTAR_DUA.latin}</p> : null}
      {showEnglishMeanings() ? (
        <p className="mt-1 text-sm leading-relaxed text-o-muted" dir="auto">
          {IFTAR_DUA.meaning}
        </p>
      ) : null}
      <SourceLine source={IFTAR_DUA.source} className="mt-1" />
    </>
  );
}
