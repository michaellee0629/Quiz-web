# 科目標籤：依書/章/題號 + 關鍵字交叉標籤
import re
B, V, F, P, I = '科目:細菌學', '科目:病毒學', '科目:真菌學', '科目:寄生蟲學', '科目:免疫學'
PH = '科目:藥理學/感染疾病的化學治療'
ID = '科目:感染科'
PN, PT, PC, PP, PA = P + '/線蟲', P + '/吸蟲', P + '/絛蟲', P + '/原蟲', P + '/節肢動物'
NEM = r'vermicularis|lumbricoides|americanus|duodenale|stercoralis|spiralis|trichiura|canis\b|bancrofti|malayi|volvulus|medinensis|ozzardi|Enterobius|Ascaris|Necator|Ancylostoma|hookworm|Strongyloides|Trichinella|trichinosis|Trichuris|whipworm|Toxocara|Wuchereria|Brugia|Onchocerca|Loa loa|Dracunculus|Anisakis|filari|pinworm|Mansonella|nematode|roundworm'
TRE = r'mansoni|haematobium|japonicum|sinensis|westermani|hepatica|Schistosom|Clonorchis|Paragonimus|Fasciola|trematode|fluke|swimmer'
CES = r'solium|saginata|granulosus|multilocularis|\blatum|Taenia|Echinococcus|Diphyllobothrium|cysticerc|Hymenolepis|tapeworm|hydatid|cestode'
PRO = r'gametocyte|vivax|falciparum|ovale|malariae|lamblia|histolytica|vaginalis|gondii|cruzi|brucei|donovani|L\. major|fowleri|microti|hominis|cayetanensis|Plasmodium|malaria|Giardia|Entamoeba|amebi|Trichomonas|trichomon|Toxoplasma|Trypanosom|Leishmania|kala-azar|Cryptosporidium|Babesia|Naegleria|Acanthamoeba|Cyclospora|Chagas|sleeping sickness|protozo|Isospora|Cystoisospora'
ART = r'scabies|Sarcoptes|louse|lice|Pediculus|Phthirus|Dermatobia|myiasis|tick paralysis|\bmites?\b|Latrodectus|Carex|chigger'
DRUG = re.compile(r'drug of choice|treatment of choice|(best|most appropriate|appropriate) (choice of )?(initial )?(antibiotics?|drugs?|regimen|therapy|treatment|antimicrobial)|best (choice of )?(antibiotic|drug)|which (one of the following )?antibiotic|antimicrobial (agents?|drugs?|therapy|resistance)|antibiotics? (therapy|resistance)|antiviral|antifungal|mode of action of|mechanism of action of|resistan(t|ce) to (penicillin|vancomycin|nafcillin|isoniazid|rifampin|fluconazole|acyclovir|methicillin|ampicillin)|chemoprophyla|prophylactic drug|be treated with|should (be )?(given|receive)', re.I)
DRUGNAMES = r'cillin|mycin|cycline|floxacin|azole\b|sulfa|trimethoprim|vancomycin|cephalo|ceftri|cefo|cefaz|rifamp|isoniazid|amphotericin|acyclovir|ganciclovir|oseltamivir|zidovudine|lamivudine|praziquantel|mebendazole|albendazole|ivermectin|chloroquine|metronidazole|penem|amantadine|ribavirin|tenofovir|caspofungin|fungin|flucytosine|terbinafine|foscarnet|primaquine|permethrin|nifurtimox|pentamidine|artemether|artesunate|pyrimethamine|clindamycin|aminoglycoside|quinolone|sulfonamide|cephalosporin|daptomycin|linezolid|tigecycline|colistin|polymyxin'

def para(t):
    s = []
    for pat, tg in ((PRO, PP), (NEM, PN), (TRE, PT), (CES, PC), (ART, PA)):
        if re.search(pat, t, re.I): s.append(tg)
    return s or [P + '/其他']

def drug(stem, opts):
    if DRUG.search(stem): return True
    n = sum(1 for o in opts if re.search(DRUGNAMES, o, re.I))
    return n >= max(3, len(opts) - 1)

def domain(t):
    """依內容猜領域（給混合章節用）"""
    if re.search(PRO + '|' + NEM + '|' + TRE + '|' + CES + '|' + ART, t, re.I): return 'P'
    if re.search(r'Candida|Cryptococc|Aspergill|Histoplasm|Coccidioid|Blastomyc|Sporothrix|Mucor|Rhizopus|Pneumocystis|dermatophyt|tinea|fung|yeast|mold|Paracoccid|Malassezia|Talaromyces|Penicillium marneffei|mycosis', t, re.I): return 'F'
    if re.search(r'vir(us|al|ion|uses)|HIV|AIDS|hepatitis|influenza(?!e)|herpes|HSV|CMV|EBV|HPV|measles|rubella|mumps|polio|rotavirus|norovirus|adenovir|rabies|prion|dengue|Zika|SARS|MERS|Creutzfeldt|kuru|zoster|varicella|smallpox|vaccinia|Ebola|hanta', t, re.I): return 'V'
    return 'B'

L_ = 'ABCDEFGHIJKL'
PARA_J46 = {6: [PP], 7: [PP], 8: [PP], 11: [PT], 13: [PP], 9: [PC]}
OVR = {'XIV2-9': [V, ID], 'XIV2-12': [V, I], 'XIV1-37': [I], 'XIV2-23': [I], 'J01-10': [P + '/其他']}
DM = {'B': B, 'V': V, 'F': F}

def tags_for(q):
    k, b, s, n = q['key'], q['book'], q['set'], q['n']
    st = q['stem']; op = q['opts']; allt = st + ' ' + ' '.join(op)
    t = []
    if b == 'J':
        c = s
        if c == 8: t = [I]
        elif c == 28: t = [PH, B]
        elif 29 <= c <= 44: t = [V]
        elif c == 45: t = [F]
        elif c == 46: t = PARA_J46.get(n) or para(st + ' ' + op[L_.index(q['ans'])])
        elif c in (1, 47):
            AO = op[L_.index(q['ans'])]; AT = st + ' ' + AO; d = domain(AO) if domain(AO) != 'B' else domain(AT); t = [DM[d]] if d != 'P' else para(st + ' ' + op[L_.index(q['ans'])])
            if c == 47: t.append(ID)
        else: t = [B]
        if c in (5, 6) and re.search(r'ATP|NADH|NADPH|TCA|glycoly|fermentation|phosphorylation|pathway|Calvin|metabolite|respiration', allt): t.append('科目:生物化學/生物能量學')
        if c == 7 and re.search(r'mRNA|DNA strand', allt): t.append('科目:生物化學/訊息大分子的結構、功能與複製')
    elif isinstance(s, int):
        c = s
        if c == 8: t = [I, B]
        elif c == 10: t = [PH, B]
        elif c == 11: t = [B, PH]
        elif 1 <= c <= 27: t = [B]
        elif c == 33: t = [V, I]
        elif c == 35: t = [PH, V]
        elif 28 <= c <= 46: t = [V]
        elif 47 <= c <= 50: t = [F]
        elif 51 <= c <= 53: t = [PP]
        elif c == 54: t = [PC]
        elif c == 55: t = [PT]
        elif c == 56: t = [PN]
        elif 57 <= c <= 68: t = [I]
        elif c == 69: t = [PA]
        if c in (12, 36) and I not in t: t.append(I)
    elif s == 'XIII':
        if n <= 158: t = [B]
        elif n <= 294: t = [V]
        elif n <= 326: t = [F]
        elif n <= 386: t = [PN] if n == 352 else para(st + ' ' + op[L_.index(q['ans'])])
        elif n <= 535: t = [I]
        elif n <= 593:
            if 546 <= n <= 550: t = [PH, B]
            elif n <= 568: t = [B]
            elif n <= 584: t = [V]
            elif n <= 587: t = [F]
            elif n <= 590: t = [PP]
            else: t = {591: [PT], 592: [PC], 593: [PN]}[n]
        else:
            AO = op[L_.index(q['ans'])]; AT = st + ' ' + AO; d = domain(AO) if domain(AO) != 'B' else domain(AT); t = [DM[d]] if d != 'P' else para(st + ' ' + op[L_.index(q['ans'])])
            t.append(ID)
    else:  # XIV
        AO = op[L_.index(q['ans'])]; AT = st + ' ' + AO; d = domain(AO) if domain(AO) != 'B' else domain(AT)
        if re.search(r'IgE|IgG|IgA|IgM|complement|hapten|hypersensitivit|MHC|Th-1|Th-2|chemokine|T cells|antibod(y|ies) (response|classes)|lupus|rheumatoid|agammaglobulin|granulomatous disease|blood types|ABO', st + ' ' + ' '.join(op[:2])) and not re.search(r'virus|bacteria|organism', st[:60], re.I):
            t = [I]
        else:
            t = [DM[d]] if d != 'P' else para(st + ' ' + op[L_.index(q['ans'])])
        if re.search(r'^(A|An) \d+-year-old|Your patient', st): t.append(ID)
    t = OVR.get(k, t)
    if PH not in t and drug(st, op): t.append(PH)
    return list(dict.fromkeys(t))
