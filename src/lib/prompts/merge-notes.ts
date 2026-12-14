import { RULES } from "./rules";

export const MERGE_NOTES = `Aynı toplantının ardışık bölümlerinden çıkarılmış notlar veriliyor. Bunları tek nota birleştir:
yinelenenleri kaldır, özeti 5-10 cümlede tut, öneri sayısı 2-3 olsun. sourceQuote ve timestampSec değerlerini değiştirme.

${RULES}`;
