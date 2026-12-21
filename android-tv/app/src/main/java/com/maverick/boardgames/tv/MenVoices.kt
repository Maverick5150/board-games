package com.maverick.boardgames.tv

/**
 * The announcers are men (the CEO, 2026-10-18: "I need men announcers"): which of the device's text-to-speech voices may speak, and the two
 * that do. Pure Kotlin with no Android types, so the rules can be run on a plain JVM; MainActivity feeds it the installed offline English
 * voices. These are the same rules, lists and ranking as ui/voice.js (the browser's voices): keep the two in step.
 *
 * A voice is a man's only when it is NAMED as one: a Google voice code or a first name on the men's list below (or a "male" mark, or
 * Samsung's "SMTm" voices). A voice that is not known is never used, and a voice on the women's list is never used even when its name also
 * matches a man's. Nothing is guessed from the pitch and nothing is pitch-shifted: no man's voice installed = no speech (the page shows
 * captions), a woman's voice is never the fallback.
 *
 * Where the gender facts come from: Google's own voice manifest (dl.google.com/android/tts/v3/voices-list-r3.proto: en-gb-x-rjs male,
 * en-gb-x-fis and en-us-x-sfg female), the Readium speech voice list (github.com/readium/speech, json/en.json) for the newer Google codes,
 * and the Apple and Microsoft voice names. (Chrome OS's "Google US English 4 (Natural)" style names exist only in a browser: only
 * ui/voice.js has those; the lists of names and codes below are the same in both files.)
 */
object MenVoices {
    /** One installed English voice. [ref] is whatever the caller wants back (MainActivity: the android.speech.tts.Voice). [network] = it needs the internet. */
    class Cand<T>(val ref: T, val name: String, val lang: String, val quality: Int, val network: Boolean = false)

    /** [men]: every man's voice, best first. [a]: the lead caller. [b]: the analyst, another man (null when the device has only one). */
    class Pick<T>(val men: List<Cand<T>>, val a: Cand<T>?, val b: Cand<T>?)

    /** What a voice's name says about its speaker; [person] tells two voices of one man apart from two men. */
    class Who(val gender: Int, val person: String, val bonus: Int)

    const val MAN = 1
    const val WOMAN = -1
    const val UNKNOWN = 0

    private fun words(s: String): Set<String> = s.split(" ").filter { it.isNotEmpty() }.toSet()

    /** men's first names: Apple, then Windows, then Amazon / Polly style, then Edge "Online (Natural)" (network voices, never installed on a device) */
    private val maleNames = words(
        "aaron alex aman arthur daniel evan gordon jamie lee nathan oliver rishi tom " +
            "david mark george james richard ravi sean " +
            "joey matthew stephen gregory russell geraint brian eric " +
            "andrew guy steffan christopher roger ryan thomas william liam prabhat connor luke chilemba mitchell abeo wayne elimu"
    )

    /** women's names: a voice with one of these is left out for good, even when it also matches a man's name */
    private val femaleNames = words(
        "samantha victoria vicki karen moira tessa fiona veena kate serena susan allison ava nicky zoe joelle noelle stephanie martha matilda catherine isha tara sangeeta kathy agnes " +
            "zira hazel linda heera eva " +
            "aria jenny michelle ana emma sonia libby maisie natasha hayley clara heather neerja emily leah yan asilia molly ezinne rosa luna imani " +
            "amy nicole olivia salli joanna kendra kimberly ivy raveena aditi niamh gwyneth ayanda lisa bixby " +
            "female woman girl"
    )

    /** Google's on-device voices (Speech Services by Google): the three letters after "-x-" are the voice */
    private val maleCodes = words("en-us-x-iom en-us-x-iol en-us-x-tpd en-gb-x-rjs en-gb-x-gbb en-gb-x-gbd en-au-x-aub en-au-x-aud en-in-x-end en-in-x-ene")
    private val femaleCodes = words("en-us-x-tpc en-us-x-iob en-us-x-iog en-us-x-tpf en-us-x-sfg en-gb-x-fis en-gb-x-gba en-gb-x-gbc en-gb-x-gbg en-au-x-aua en-au-x-auc en-in-x-ena en-in-x-enc en-in-x-ahp")

    private val siriMen = words("aaron arthur gordon")

    private val codeRe = Regex("""\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b""")
    private val variantRe = Regex("""(?:([a-z]{2,3}-[a-z]{2,4}-x-[a-z]{3}))?#(fe)?male_?(\d*)""")
    private val tokenRe = Regex("""[^a-z0-9]+""")
    private val smtFemaleRe = Regex("""^smtf\d""")
    private val smtMaleRe = Regex("""^smtm\d""")
    private val junkRe = Regex("""[^a-z0-9]+""")

    /** What the voice's [rawName] (Android's Voice.getName(), e.g. "en-us-x-iom-local") says about who speaks. */
    fun who(rawName: String): Who {
        val n = rawName.lowercase()
        val c = codeRe.find(n)
        val code = if (c != null) c.groupValues[1] + "-x-" + c.groupValues[2] else ""
        // Google's own variant label ("en-us-x-sfg#male_1" = a male variant of a base voice, whatever the base voice is) says it outright
        val m = variantRe.find(n)
        if (m != null) {
            val fem = m.groupValues[2].isNotEmpty()
            return Who(if (fem) WOMAN else MAN, m.groupValues[1] + "#" + m.groupValues[2] + "male" + m.groupValues[3], -30)
        }
        // women first: any sign of a woman's voice leaves it out for good
        if (code in femaleCodes) return Who(WOMAN, "", 0)
        val toks = n.split(tokenRe).filter { it.isNotEmpty() }
        if (toks.any { it in femaleNames || smtFemaleRe.containsMatchIn(it) }) return Who(WOMAN, "", 0)
        if (code in maleCodes) return Who(MAN, code, 12 + (if (code == "en-us-x-iom") 5 else if (code == "en-us-x-iol") 4 else 0))
        var man = false
        for (t in toks) {
            if (t in maleNames) return Who(MAN, t, if (t == "alex") 20 else if (t in siriMen) 4 else 0)
            if (t == "male" || smtMaleRe.containsMatchIn(t)) man = true
        }
        if (man) return Who(MAN, n.replace(junkRe, " ").trim(), 0)
        return Who(UNKNOWN, "", 0)
    }

    /** The ranking among men (higher is better; -1 = not a man's voice we can use): the accent, then the engine's own quality grade. */
    fun rank(name: String, lang: String, quality: Int): Int {
        val l = lang.lowercase().replace('_', '-')
        if (l != "en" && !l.startsWith("en-")) return -1   // English only (the caller already passes English voices; this keeps the rule the same as ui/voice.js)
        val w = who(name)
        if (w.gender != MAN) return -1
        var s = 100 + (quality - 300) / 10 + w.bonus
        s += if (l == "en-us") 30
        else if (l == "en-gb") 26
        else if (l.startsWith("en-au") || l.startsWith("en-ca") || l.startsWith("en-ie") || l.startsWith("en-nz")) 18
        else 10
        return s
    }

    // ---- THE BEST HUMAN-SOUNDING VOICE (the CEO, 2026-12-20: "I want a human voice"). Same grades as ui/voice.js (hub-v48): the voice that sounds most
    // human wins whoever speaks; a man's voice is only a tie-break (+8), as on the page. The men-only functions above stay for tests and old callers. ----
    private val robotRe = Regex("""espeak|e-speak|flite|festival|\bpico\b|svox|mbrola|robot""")
    private val naturalRe = Regex("""natural|neural|multilingual|wavenet|journey|chirp|studio""")
    private val sirisRe = Regex("""\bsiri\b""")
    private val smtRe = Regex("""\bsmt[mf]\d|samsung""")
    private val stopWords = words(
        "microsoft google apple amazon chrome os us uk english male female online natural neural premium enhanced compact network local desktop mobile voice united states kingdom australia canada india ireland south africa new zealand en"
    )

    /** How human the voice sounds, 12..100 (the grades of ui/voice.js qualityOf). A name the lists do not know is graded by Android's own
     *  quality mark of the voice (100 very low .. 500 very high): about 46 .. 70, so a named natural voice always beats an unnamed one. */
    fun qualityOf(rawName: String, quality: Int): Int {
        val n = rawName.lowercase()
        if (robotRe.containsMatchIn(n)) return 12
        if (naturalRe.containsMatchIn(n)) return 100
        if (sirisRe.containsMatchIn(n)) return 96
        if (n.contains("premium")) return 94
        if (n.contains("enhanced")) return 84
        if (codeRe.containsMatchIn(n)) return if (n.contains("network")) 76 else 82
        if (smtRe.containsMatchIn(n)) return 40
        return (58 + (quality - 300) / 16).coerceIn(30, 72)
    }

    /** The score of one English voice (higher is better, -1 = not English): quality, then the accent (US 6, UK 4, other English 2), a man's voice 8, a network voice -4. */
    fun score(name: String, lang: String, quality: Int, network: Boolean): Int {
        val l = lang.lowercase().replace('_', '-')
        if (l != "en" && !l.startsWith("en-")) return -1
        var s = qualityOf(name, quality)
        s += if (l == "en-us") 6
        else if (l == "en-gb") 4
        else if (l.startsWith("en-au") || l.startsWith("en-ca") || l.startsWith("en-ie") || l.startsWith("en-nz")) 2
        else 0
        if (who(name).gender == MAN) s += 8
        if (network) s -= 4
        return s
    }

    /** Who the voice is: two quality levels of one person are one person (the voice code, else the first word of the name that is not a label). */
    fun personOf(name: String): String {
        val w = who(name)
        if (w.person.isNotEmpty()) return w.person
        val n = name.lowercase()
        val c = codeRe.find(n)
        if (c != null) return c.groupValues[1] + "-x-" + c.groupValues[2]
        for (t in n.split(tokenRe)) {
            if (t.isNotEmpty() && t !in stopWords && !t.all { it.isDigit() }) return t
        }
        return n
    }

    /** Every English voice of [all], best first. [Pick.men] holds ALL of them (men or not), [Pick.a] the best (the lead caller), [Pick.b] the best OTHER
     *  person within 12 quality points of the caller's (the analyst); null when there is none (both then use the caller and the page sets them apart by pitch). */
    fun <T> pickBest(all: List<Cand<T>>): Pick<T> {
        val ranked = all.map { Ranked(it, score(it.name, it.lang, it.quality, it.network)) }
            .filter { it.score >= 0 }
            .sortedWith(compareBy<Ranked<T>>({ -it.score }, { it.cand.name }))
        val voices = ranked.map { it.cand }
        val a = voices.firstOrNull()
        if (a == null) return Pick(voices, null, null)
        val floor = qualityOf(a.name, a.quality) - 12
        val personA = personOf(a.name)
        val b = voices.firstOrNull { personOf(it.name) != personA && qualityOf(it.name, it.quality) >= floor }
        return Pick(voices, a, b)
    }

    private class Ranked<T>(val cand: Cand<T>, val score: Int)

    /** The men among [all], best first; the caller is the best, the analyst the best OTHER man (two voices of one name are one man). */
    fun <T> pick(all: List<Cand<T>>): Pick<T> {
        val ranked = all.map { Ranked(it, rank(it.name, it.lang, it.quality)) }
            .filter { it.score >= 0 }
            .sortedWith(compareBy<Ranked<T>>({ -it.score }, { it.cand.name }))
        val men = ranked.map { it.cand }
        val a = men.firstOrNull()
        val b = if (a == null) null else men.firstOrNull { who(it.name).person != who(a.name).person }
        return Pick(men, a, b)
    }
}
