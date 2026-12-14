import type { ResearchResult } from "@/lib/tasks/types";

export function ResearchView({ result }: { result: ResearchResult | null }) {
  if (!result)
    return <p className="text-muted-foreground">Sonuç saklama süresi dolduğu için silindi.</p>;
  return (
    <div className="border-border space-y-3 border-t pt-3">
      <p className="whitespace-pre-wrap">{result.text}</p>
      {result.sources.length > 0 ? (
        <div>
          <h3 className="font-semibold">Kaynaklar</h3>
          <ul className="list-disc pl-5">
            {result.sources.map((source, i) => (
              <li key={i}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-muted-foreground">
          Kaynak bulunamadı. Bu metni doğrulanmamış bilgi say.
        </p>
      )}
      {result.suggestionsHtml && (
        // Google'ın arama önerileri değiştirilmeden gösterilmeli; betik çalıştırmayan bir çerçevede durur.
        <iframe
          title="Google arama önerileri"
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={`<base target="_blank">${result.suggestionsHtml}`}
          className="h-16 w-full border-0"
        />
      )}
    </div>
  );
}
