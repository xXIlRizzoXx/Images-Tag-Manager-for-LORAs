; ============================================================================
;  ITALIANO: Personalizzazione dell'installer NSIS di Images Tag Manager.
;
;    - PAGINA DI BENVENUTO con la fascia illustrata a sinistra.
;      electron-builder NON la mette: l'installer assistito parte dritto dalla
;      scelta cartella. Senza questa pagina l'immagine laterale si vedrebbe
;      soltanto alla fine.
;    - PAGINA FINALE con due caselle:
;        [x] Esegui <app>                     (nativa MUI)
;        [x] Crea un collegamento sul desktop (aggiunta qui, riusando lo slot
;            "SHOWREADME" della pagina finale MUI: electron-builder non offre
;            nativamente questa casella)
;
;  ENGLISH: NSIS installer customization for Images Tag Manager.
;    - WELCOME page with the illustrated sidebar (electron-builder does not
;      add one; without it the sidebar art would only show on the last page).
;    - FINISH page with "Run app" (native MUI) + "Create a desktop shortcut"
;      (added here by reusing the MUI finish-page "SHOWREADME" slot).
;
;  Le immagini del wizard le genera scripts/make-installer-art.mjs ed
;  electron-builder le raccoglie per convenzione sul nome:
;      build/installerSidebar.bmp     164 x 314   -> MUI_WELCOMEFINISHPAGE_BITMAP
;      build/uninstallerSidebar.bmp   164 x 314   -> MUI_UNWELCOMEFINISHPAGE_BITMAP
;      build/installerHeader.bmp      150 x  57   -> MUI_HEADERIMAGE_BITMAP
;  (vedi node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js:419-429)
;
;  ----------------------------------------------------------------------------
;  ATTENZIONE / CAUTION - dove mettere le Function
;
;  Questo file viene incluso MOLTO PRESTO nello script generato: alla riga ~81,
;  mentre "!addplugindir" (che dice a NSIS dove sta il plugin StdUtils) arriva
;  solo alla riga ~84. Verificato leggendo release/builder-debug.yml.
;
;  Conseguenza: una Function scritta al livello principale di questo file, se
;  chiama ${StdUtils.*}, NON compila:
;      "Plugin not found, cannot call StdUtils::ExecShellAsUser"
;  e non c'entra nulla la passata del disinstallatore.
;
;  Le Function vanno quindi dentro la macro customHeader, che electron-builder
;  inserisce a installer.nsi:45 - cioe' DOPO !addplugindir e DOPO addLangs.
;  Definire una macro qui sopra va invece benissimo: il corpo viene compilato
;  dove la macro viene inserita, non dove viene definita.
;
;  Nota sulle guardie: BUILD_UNINSTALLER e' l'unico define che distingue le due
;  passate (NsisTarget.js:349 lo mette, :373 lo toglie). UNINSTALLER_OUT_FILE
;  sembra equivalente ma e' definito in ENTRAMBE (:350, :299, :374): usarlo
;  spegne le pagine personalizzate anche nell'installer, in silenzio.
;
;  CAUTION: this file is included at generated-script line ~81, BEFORE
;  !addplugindir at line ~84 - so top-level Functions calling ${StdUtils.*}
;  fail to compile in BOTH passes. Put them inside customHeader, which is
;  inserted at installer.nsi:45 (after !addplugindir and after addLangs).
;  Use BUILD_UNINSTALLER to tell the passes apart, never UNINSTALLER_OUT_FILE
;  (defined in both).
; ============================================================================

; ITALIANO: Firma in basso a sinistra, su tutte le pagine del wizard e anche
;           nel disinstallatore. Sovrascrive common.nsh:4, che viene incluso
;           prima: in NSIS vince l'ultima BrandingText.
;           Solo caratteri ASCII: il file e' senza BOM e i caratteri accentati
;           diventerebbero illeggibili.
; ENGLISH: Etched signature at the bottom-left of every wizard page and of the
;          uninstaller. Overrides common.nsh:4 (included earlier - in NSIS the
;          last BrandingText wins). ASCII only: this file has no BOM.
; ITALIANO: Stato della casella "installazione pulita". Le Var vanno dichiarate al livello
;           principale, mai dentro una Function; questo file e' incluso al livello
;           principale dello script generato, quindi qui va bene.
; ENGLISH: State of the "clean install" checkbox. Var must be declared at top level, never
;          inside a Function; this file is included at the generated script's top level.
; ITALIANO: Solo nella passata dell'INSTALLER. Il disinstallatore non ha ne' la pagina ne'
;           la cancellazione, quindi li' queste due Var sarebbero dichiarate e mai usate:
;           NSIS lo segnala (warning 6001) e warningsAsErrors lo trasforma in un errore.
;           Verificato: e' esattamente cosi' che si e' fermata la prima costruzione.
; ENGLISH: INSTALLER pass only. The uninstaller has neither the page nor the deletion, so
;          there these two Var would be declared and never used: NSIS reports it (warning
;          6001) and warningsAsErrors turns it into an error. Verified: that is exactly how
;          the first build stopped.
!ifndef BUILD_UNINSTALLER
  Var CleanInstall
  Var CleanInstallCheckbox
  ; ITALIANO: "1" se all'avvio dell'installer c'era gia' il collegamento sul desktop (customInit).
  ; ENGLISH: "1" if the desktop shortcut was already there when the installer started (customInit).
  Var DesktopShortcutWasThere
!endif

!macro customHeader
  BrandingText "${PRODUCT_NAME} ${VERSION} - by xXIlRizzoXx"

  !ifndef BUILD_UNINSTALLER
    ; ITALIANO: Etichette tradotte del wizard. Le includo QUI perche' questa macro
    ;           viene inserita dopo addLangs, quindi le costanti ${LANG_*} esistono.
    ;           Il file e' a parte perche' contiene accenti e alfabeti non latini e
    ;           dev'essere UTF-8 con BOM, mentre questo file resta ASCII puro.
    ;           Percorso: serve ${BUILD_RESOURCES_DIR} (= cartella build/, definito da
    ;           electron-builder). NON usare ${__FILEDIR__}: il corpo della macro viene
    ;           espanso dentro lo script passato a makensis via stdin, dove quella
    ;           variabile non punta piu' a questa cartella e la compilazione fallisce.
    ; ENGLISH: Translated wizard labels. Included HERE because this macro is inserted
    ;          after addLangs, so the ${LANG_*} constants exist. Kept in a separate
    ;          file because it needs accents and non-Latin alphabets (UTF-8 with BOM),
    ;          while this file stays pure ASCII.
    ;          Path: use ${BUILD_RESOURCES_DIR} (= the build/ folder, defined by
    ;          electron-builder). Do NOT use ${__FILEDIR__}: the macro body is expanded
    ;          inside the script piped to makensis through stdin, where that variable no
    ;          longer points here and compilation fails.
    !include "${BUILD_RESOURCES_DIR}\lang-strings.nsh"

    ; ITALIANO: Avvia l'app al termine, NON con i privilegi dell'installer.
    ; ENGLISH: Launch the app at the end, NOT with installer privileges.
    Function StartAppAfterInstall
      ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "open" ""
    FunctionEnd

    ; ITALIANO: Crea il collegamento sul desktop solo se la casella e' spuntata.
    ;           Nome scritto per esteso: deve combaciare con quello cancellato
    ;           dal disinstallatore, dove i define non sono disponibili.
    ; ENGLISH: Create the desktop shortcut only when the checkbox is ticked.
    ;          Literal name: it must match the one deleted by the uninstaller,
    ;          where the defines are not available.
    ; ITALIANO: Pagina "installazione pulita". Compare SOLO se in %APPDATA% c'e' gia'
    ;           qualcosa da cancellare: alla prima installazione la domanda non avrebbe senso.
    ;           Abort dentro una funzione di CREAZIONE pagina vuol dire "salta questa pagina",
    ;           non annulla l'installazione.
    ;           La guardia !ifdef e' la stessa che usa electron-builder in uninstaller.nsh:242
    ;           e non e' pignoleria: se APP_PACKAGE_NAME non fosse definito, il percorso
    ;           diventerebbe "$APPDATA\" e la cancellazione porterebbe via TUTTA la Roaming.
    ;           Salti relativi (+2, 0) invece di etichette: un'etichetta non usata sarebbe un
    ;           avviso NSIS, e warningsAsErrors trasforma ogni avviso in un errore.
    ;           nsDialogs e LogicLib arrivano da MUI2.nsh (installer.nsi:9), incluso prima di
    ;           questa macro: non vanno re-inclusi.
    ; ENGLISH: The "clean install" page. Shown ONLY when %APPDATA% already holds something to
    ;          delete; on a first install the question would be meaningless. Abort inside a page
    ;          CREATE function means "skip this page", it does not cancel the install.
    ;          The !ifdef guard is the one electron-builder itself uses (uninstaller.nsh:242):
    ;          without it an undefined APP_PACKAGE_NAME would make the path "$APPDATA\" and
    ;          the deletion would take the whole Roaming folder with it. Relative jumps instead
    ;          of labels: an unused label is an NSIS warning, and warningsAsErrors fails on it.
    Function CleanInstallPageCreate
      !ifndef APP_PACKAGE_NAME
        Abort
      !else
        IfFileExists "$APPDATA\${APP_PACKAGE_NAME}\*.*" +2 0
          Abort
        !insertmacro MUI_HEADER_TEXT "$(CLEAN_INSTALL_TITLE)" "$(CLEAN_INSTALL_SUBTITLE)"
        nsDialogs::Create 1018
        Pop $0
        ${If} $0 == error
          Abort
        ${EndIf}
        ${NSD_CreateCheckbox} 0 0 100% 12u "$(CLEAN_INSTALL_CHECK)"
        Pop $CleanInstallCheckbox
        ${NSD_CreateLabel} 0 20u 100% 118u "$(CLEAN_INSTALL_DESC)"
        Pop $0
        nsDialogs::Show
      !endif
    FunctionEnd

    ; ITALIANO: Lo stato si legge USCENDO dalla pagina: dopo nsDialogs::Show i controlli non
    ;           esistono piu'. Se la pagina e' stata saltata, $CleanInstall resta vuoto e la
    ;           cancellazione non parte.
    ; ENGLISH: Read the state on the way OUT: after nsDialogs::Show the controls are gone. If
    ;          the page was skipped, $CleanInstall stays empty and nothing is deleted.
    Function CleanInstallPageLeave
      ${NSD_GetState} $CleanInstallCheckbox $CleanInstall
    FunctionEnd

    Function CreateDesktopShortcutNow
      CreateShortCut "$DESKTOP\Images Tag Manager for LORAs.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0
    FunctionEnd
  !endif
!macroend

!ifndef BUILD_UNINSTALLER

  ; ITALIANO: Pagina di benvenuto. Titolo e testo li mette MUI nella lingua
  ;           scelta all'avvio: tradotti in tutte e 9 le lingue, gratis.
  ;
  ;           In cima al testo aggiungo l'AVVISO ANTIVIRUS. Il programma non e'
  ;           firmato digitalmente (il certificato e' a pagamento), quindi Windows
  ;           SmartScreen puo' dire "editore sconosciuto" e qualche antivirus puo'
  ;           insospettirsi: l'avviso spiega perche' succede e come proseguire.
  ;           Va PRIMA del testo standard cosi' si legge subito, e la pagina si
  ;           chiude comunque con l'invito standard a premere Avanti.
  ;
  ;           $(MUI_TEXT_WELCOME_INFO_TEXT) e' il testo standard di MUI, gia'
  ;           tradotto: riusandolo non perdo le traduzioni native. Le stringhe
  ;           $(...) NSIS le risolve a fine compilazione, quindi si possono usare
  ;           qui anche se AV_NOTICE_TEXT viene definita piu' avanti, dentro
  ;           customHeader (stesso schema di DESKTOP_SHORTCUT_TEXT).
  ; ENGLISH: Welcome page. MUI supplies the localized title/body for the
  ;          language picked at startup - free translation in all 9 languages.
  ;
  ;          The ANTIVIRUS NOTICE is prepended to that text. The program is not
  ;          code-signed (the certificate costs money), so Windows SmartScreen may
  ;          say "unknown publisher" and some antivirus may get suspicious: the
  ;          notice explains why it happens and how to proceed. It goes BEFORE the
  ;          standard text so it is read first, while the page still ends with the
  ;          standard "click Next" prompt.
  ;
  ;          $(MUI_TEXT_WELCOME_INFO_TEXT) is MUI's own already-translated body:
  ;          reusing it keeps the native translations. NSIS resolves $(...) strings
  ;          at the end of compilation, so they can be used here even though
  ;          AV_NOTICE_TEXT is defined later, inside customHeader (same pattern as
  ;          DESKTOP_SHORTCUT_TEXT).
  !macro customWelcomePage
    !define MUI_WELCOMEPAGE_TEXT "$(AV_NOTICE_TEXT)$\r$\n$\r$\n$(MUI_TEXT_WELCOME_INFO_TEXT)"
    !insertmacro MUI_PAGE_WELCOME
  !macroend

  !macro customFinishPage
    ; --- Casella 1: esegui l'app / Checkbox 1: run the app ---
    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartAppAfterInstall"

    ; --- Casella 2: collegamento sul desktop / Checkbox 2: desktop shortcut ---
    ; ITALIANO: etichetta TRADOTTA nelle 9 lingue. $(...) e' una stringa di lingua:
    ;           NSIS la risolve a fine compilazione, quindi si puo' usare qui anche
    ;           se le LangString sono definite piu' avanti (in customHeader, dopo il
    ;           caricamento delle lingue). Cosi' tutto il wizard e' nella lingua
    ;           scelta all'avvio, questa casella compresa.
    ; ENGLISH: label TRANSLATED into all 9 languages. $(...) is a language string:
    ;          NSIS resolves it at the end of compilation, so it can be used here even
    ;          though the LangStrings are defined later (in customHeader, after the
    ;          languages are loaded). The whole wizard, this checkbox included, now
    ;          follows the language picked at startup.
    !define MUI_FINISHPAGE_SHOWREADME ""
    !define MUI_FINISHPAGE_SHOWREADME_TEXT "$(DESKTOP_SHORTCUT_TEXT)"
    !define MUI_FINISHPAGE_SHOWREADME_FUNCTION "CreateDesktopShortcutNow"

    !insertmacro MUI_PAGE_FINISH
  !macroend

  ; ITALIANO: electron-builder inserisce questa macro fra la pagina della cartella e
  ;           MUI_PAGE_INSTFILES (assistedInstaller.nsh:42-44): e' il punto giusto per una
  ;           domanda che riguarda l'installazione ma va fatta prima di toccare il disco.
  ; ENGLISH: electron-builder inserts this macro between the directory page and
  ;          MUI_PAGE_INSTFILES (assistedInstaller.nsh:42-44) - the right spot for a question
  ;          about the install that has to be asked before anything is written.
  !macro customPageAfterChangeDir
    Page custom CleanInstallPageCreate CleanInstallPageLeave
  !macroend

!endif

; ITALIANO: Il controllo "il programma e' aperto?" prima di installare (e di disinstallare).
;           Quello standard di electron-builder, con PowerShell, cerca SOLO i processi il cui
;           percorso comincia con la cartella di installazione. La versione portable gira invece
;           da %TEMP%\<codice>\, con la stessa cartella dati e lo stesso blocco "una sola istanza":
;           non veniva vista ne' chiusa. Alla fine "Esegui" avviava l'exe nuovo, che si chiudeva
;           subito e rimetteva davanti la finestra VECCHIA, e l'installazione pulita cancellava la
;           cartella dati sotto un programma aperto.
;           Qui si riusa lo stesso flusso standard (messaggio, chiusura gentile, poi forzata,
;           nuovo tentativo) ma con il suo ramo che cerca per NOME dell'exe fra i processi
;           dell'utente, in qualunque cartella (tasklist/taskkill): basta dire che PowerShell
;           "non c'e'" ($IsPowerShellAvailable = 1).
;           Definendo questa macro, electron-builder non include piu' getProcessInfo.nsh e non
;           dichiara $pid (allowOnlyOneInstallerInstance.nsh, !ifmacrondef in cima): il flusso
;           standard li usa, quindi li mettiamo qui, al livello principale, per tutte e due le
;           passate. Questo file e' incluso PRIMA di quello del modello (intestazione comune).
; ENGLISH: The "is the program open?" check before installing (and uninstalling). The standard
;          electron-builder one, with PowerShell, looks ONLY at processes whose path starts with
;          the install folder. The portable version runs from %TEMP%\<id>\ instead, with the same
;          data folder and the same single-instance lock: it was neither seen nor closed. At the
;          end "Run" started the new exe, which quit at once and brought the OLD window back, and
;          the clean install deleted the data folder under a running program.
;          Here the same standard flow is reused (message, graceful close, then forced, retry) but
;          through its branch that searches by the exe NAME among the user's processes, in any
;          folder (tasklist/taskkill): it is enough to say PowerShell "is not there"
;          ($IsPowerShellAvailable = 1).
;          With this macro defined, electron-builder no longer includes getProcessInfo.nsh nor
;          declares $pid (allowOnlyOneInstallerInstance.nsh, !ifmacrondef at its top): the standard
;          flow uses them, so they go here, at top level, for both passes. This file is included
;          BEFORE the template's one (common header).
!include "getProcessInfo.nsh"
Var pid

!macro customCheckAppRunning
  Var /GLOBAL IsPowerShellAvailable
  StrCpy $IsPowerShellAvailable 1
  !insertmacro _CHECK_APP_RUNNING
  !ifndef BUILD_UNINSTALLER
    !insertmacro replaceOldUninstaller
  !endif
!macroend

; ITALIANO: I FILE DEL PROGRAMMA, uno per uno. Il disinstallatore standard di electron-builder toglie
;           tutta la cartella (RMDir /r $INSTDIR), senza Cestino, e gira anche a ogni aggiornamento:
;           foto e .txt tenuti nella cartella del programma sparivano per sempre. Qui si tolgono solo i
;           file che installiamo noi, elencati per nome. Niente caratteri jolly (*.dll, *.json, *.txt):
;           prenderebbero anche file dell'utente. Un file nuovo di Electron va aggiunto qui: lo controlla
;           scripts/test-installer-keep-user-files.mjs. app-update.yml lo aggiungeva electron-builder alle
;           build fatte da un clone (ora "publish": null in package.json lo evita): si toglie a chi ce l'ha.
;           ACTION e' il nome della macro da applicare.
; ENGLISH: THE PROGRAM'S FILES, one by one. electron-builder's standard uninstaller removes the whole
;          folder (RMDir /r $INSTDIR), without the Recycle Bin, and it also runs on every update: photos
;          and .txt files kept in the program folder were gone for good. Here only the files we install
;          are removed, listed by name. No wildcards (*.dll, *.json, *.txt): they would take the user's
;          files too. A new Electron file must be added here: scripts/test-installer-keep-user-files.mjs
;          checks it. app-update.yml was added by electron-builder to builds made from a clone (now
;          "publish": null in package.json prevents it): it is removed where it already exists. ACTION is
;          the name of the macro to apply.
!macro forEachProgramFile ACTION FOLDER
  !insertmacro ${ACTION} "${FOLDER}" "${APP_EXECUTABLE_FILENAME}"
  !insertmacro ${ACTION} "${FOLDER}" "LICENSE.electron.txt"
  !insertmacro ${ACTION} "${FOLDER}" "LICENSES.chromium.html"
  !insertmacro ${ACTION} "${FOLDER}" "chrome_100_percent.pak"
  !insertmacro ${ACTION} "${FOLDER}" "chrome_200_percent.pak"
  !insertmacro ${ACTION} "${FOLDER}" "d3dcompiler_47.dll"
  !insertmacro ${ACTION} "${FOLDER}" "dxcompiler.dll"
  !insertmacro ${ACTION} "${FOLDER}" "dxil.dll"
  !insertmacro ${ACTION} "${FOLDER}" "ffmpeg.dll"
  !insertmacro ${ACTION} "${FOLDER}" "icudtl.dat"
  !insertmacro ${ACTION} "${FOLDER}" "libEGL.dll"
  !insertmacro ${ACTION} "${FOLDER}" "libGLESv2.dll"
  !insertmacro ${ACTION} "${FOLDER}" "resources.pak"
  !insertmacro ${ACTION} "${FOLDER}" "snapshot_blob.bin"
  !insertmacro ${ACTION} "${FOLDER}" "v8_context_snapshot.bin"
  !insertmacro ${ACTION} "${FOLDER}" "vk_swiftshader.dll"
  !insertmacro ${ACTION} "${FOLDER}" "vk_swiftshader_icd.json"
  !insertmacro ${ACTION} "${FOLDER}" "vulkan-1.dll"
  !insertmacro ${ACTION} "${FOLDER}" "uninstallerIcon.ico"
  !insertmacro ${ACTION} "${FOLDER}" "resources\app.asar"
  !insertmacro ${ACTION} "${FOLDER}" "resources\elevate.exe"
  !insertmacro ${ACTION} "${FOLDER}" "resources\app-update.yml"
  !insertmacro ${ACTION} "${FOLDER}" "locales\af.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\am.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ar.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\bg.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\bn.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ca.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\cs.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\da.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\de.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\el.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\en-GB.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\en-US.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\es-419.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\es.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\et.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\fa.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\fi.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\fil.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\fr.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\gu.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\he.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\hi.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\hr.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\hu.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\id.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\it.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ja.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\kn.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ko.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\lt.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\lv.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ml.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\mr.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ms.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\nb.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\nl.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\pl.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\pt-BR.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\pt-PT.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ro.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ru.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\sk.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\sl.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\sr.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\sv.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\sw.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ta.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\te.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\th.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\tr.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\uk.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\ur.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\vi.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\zh-CN.pak"
  !insertmacro ${ACTION} "${FOLDER}" "locales\zh-TW.pak"
!macroend

!macro deleteProgramFile FOLDER FILE
  Delete "${FOLDER}\${FILE}"
!macroend

; ITALIANO: Sposta un file nella cartella temporanea; al primo che non si sposta (occupato) $R0 ne tiene
;           il nome e gli altri non si toccano piu'. Si guarda anche se l'originale c'e' ancora: con un
;           exe in esecuzione e la cartella temporanea su un altro disco, Rename copia il file, dice che e'
;           riuscito e lascia l'originale dov'era.
; ENGLISH: Moves a file to the temporary folder; at the first one that cannot be moved (busy) $R0 keeps
;          its name and the others are left alone. The original is also checked: with a running exe and the
;          temporary folder on another drive, Rename copies the file, reports success and leaves the
;          original where it was.
!macro setAsideProgramFile FOLDER FILE
  ${if} $R0 == ""
  ${andIf} ${FileExists} "${FOLDER}\${FILE}"
    ClearErrors
    Rename "${FOLDER}\${FILE}" "$PLUGINSDIR\old-install\${FILE}"
    ${if} ${Errors}
    ${orIf} ${FileExists} "${FOLDER}\${FILE}"
      StrCpy $R0 "${FOLDER}\${FILE}"
    ${endIf}
  ${endIf}
!macroend

; ITALIANO: Rimette al suo posto un file messo da parte. Se l'originale c'e' ancora (vedi sopra) butta la
;           copia: rimasta li', farebbe fallire il Rename del tentativo dopo.
; ENGLISH: Puts a file that was set aside back in place. If the original is still there (see above) it throws
;          the copy away: left there, it would make the Rename of the next attempt fail.
!macro restoreProgramFile FOLDER FILE
  ${if} ${FileExists} "${FOLDER}\${FILE}"
    Delete "$PLUGINSDIR\old-install\${FILE}"
  ${else}
    Rename "$PLUGINSDIR\old-install\${FILE}" "${FOLDER}\${FILE}"
  ${endIf}
!macroend

; ITALIANO: Toglie il programma da una cartella e lascia tutto il resto. RMDir senza /r toglie una
;           cartella solo se e' vuota. Gli unici .pak dentro locales sono le lingue di Chromium: quelle di
;           oggi sono in forEachProgramFile (cosi' una occupata si vede), *.pak toglie quelle di versioni
;           vecchie che Electron non distribuisce piu'.
; ENGLISH: Removes the program from a folder and leaves everything else. RMDir without /r removes a
;          folder only when it is empty. The only .pak files inside locales are Chromium's languages:
;          today's ones are in forEachProgramFile (so a busy one is noticed), *.pak removes those of old
;          versions that Electron no longer ships.
!macro removeProgramFrom FOLDER
  SetOutPath $TEMP
  !insertmacro forEachProgramFile deleteProgramFile "${FOLDER}"
  Delete "${FOLDER}\${UNINSTALL_FILENAME}"
  Delete "${FOLDER}\locales\*.pak"
  RMDir "${FOLDER}\locales"
  RMDir "${FOLDER}\resources"
  RMDir "${FOLDER}"
!macroend

; ITALIANO: Il disinstallatore: electron-builder usa questa macro AL POSTO del suo blocco che cancella la
;           cartella intera (uninstaller.nsh). In un aggiornamento resta la sua protezione: prima si
;           mettono da parte i file, e se uno e' occupato si rimette tutto a posto e ci si ferma
;           (l'installer riprova). un.atomicRMDir del modello non si usa: sposterebbe nella cartella
;           temporanea, che poi viene buttata, anche i file dell'utente.
; ENGLISH: The uninstaller: electron-builder uses this macro INSTEAD of its block that deletes the whole
;          folder (uninstaller.nsh). During an update its safety net stays: the files are set aside
;          first, and if one is busy everything is put back and we stop (the installer retries). The
;          template's un.atomicRMDir is not used: it would also move the user's files to the temporary
;          folder, which is then thrown away.
!macro customRemoveFiles
  ${if} ${isUpdated}
    CreateDirectory "$PLUGINSDIR\old-install\resources"
    CreateDirectory "$PLUGINSDIR\old-install\locales"
    StrCpy $R0 ""
    !insertmacro forEachProgramFile setAsideProgramFile "$INSTDIR"
    ${if} $R0 != ""
      DetailPrint "File is busy, aborting: $R0"
      Push ""
      Call un.restoreFiles
      Pop $R0
      Abort "Can't move the program files out of $INSTDIR."
    ${endIf}
  ${endIf}
  !insertmacro removeProgramFrom "$INSTDIR"
!macroend

; ITALIANO: In un aggiornamento gira il disinstallatore della versione GIA' installata: fino alla 2.0.5 e'
;           quello che cancella la cartella intera. Si riconosce perche' nel registro manca il segno
;           RemovesOnlyOwnFiles (lo scrive customInstall; ogni disinstallatore cancella quella chiave).
;           In quel caso i file vecchi li togliamo noi e cancelliamo la voce di disinstallazione: senza
;           UninstallString, uninstallOldVersion non fa partire niente. La voce la riscrive subito dopo
;           registryAddInstallInfo. Si sta qui, in customCheckAppRunning, perche' e' l'ultimo punto
;           nostro prima di uninstallOldVersion (installSection.nsh), a programma gia' chiuso.
;           Con un file occupato vale la protezione del modello: si rimette tutto a posto e si riprova, 5
;           volte; poi si chiede (con /S vale Annulla). Annulla esce prima di toccare il registro: programma
;           vecchio e voce di disinstallazione restano. $R0 lo usa setAsideProgramFile. Prima di uscire si
;           rimette a posto ancora una volta, per un file trattenuto nella cartella temporanea.
; ENGLISH: During an update the uninstaller that runs is the one ALREADY installed: up to 2.0.5 that is
;          the one deleting the whole folder. It is recognised by the missing RemovesOnlyOwnFiles mark in
;          the registry (customInstall writes it; every uninstaller deletes that key). In that case we
;          remove the old files ourselves and delete the uninstall entry: without UninstallString,
;          uninstallOldVersion starts nothing. registryAddInstallInfo writes the entry again right after.
;          It sits here, in customCheckAppRunning, because that is our last spot before
;          uninstallOldVersion (installSection.nsh), with the program already closed.
;          With a busy file the template's safety net holds: everything is put back and we retry, 5 times;
;          then we ask (with /S the answer is Cancel). Cancel quits before touching the registry: the old
;          program and its uninstall entry stay. $R0 is used by setAsideProgramFile. Before quitting, the
;          files are put back once more, for one that was being held in the temporary folder.
!macro replaceOldUninstaller
  ReadRegStr $R2 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" InstallLocation
  ReadRegStr $R1 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" RemovesOnlyOwnFiles
  ${if} $R2 != ""
  ${andIf} $R1 != "true"
    CreateDirectory "$PLUGINSDIR\old-install\resources"
    CreateDirectory "$PLUGINSDIR\old-install\locales"
    StrCpy $R1 0
    setAsideOldProgram:
    StrCpy $R0 ""
    !insertmacro forEachProgramFile setAsideProgramFile "$R2"
    ${if} $R0 != ""
      DetailPrint "File is busy: $R0"
      !insertmacro forEachProgramFile restoreProgramFile "$R2"
      IntOp $R1 $R1 + 1
      ${if} $R1 >= 5
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY setAsideOldProgram
        !insertmacro forEachProgramFile restoreProgramFile "$R2"
        SetErrorLevel 2
        Quit
      ${endIf}
      Sleep 1000
      Goto setAsideOldProgram
    ${endIf}
    !insertmacro removeProgramFrom "$R2"
    !insertmacro forEachProgramFile deleteProgramFile "$PLUGINSDIR\old-install"
    DeleteRegKey SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}"
    !ifdef UNINSTALL_REGISTRY_KEY_2
      DeleteRegKey SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY_2}"
    !endif
    ClearErrors
  ${endIf}
!macroend

; ITALIANO: La cancellazione vera, solo se la casella era spuntata. Sta in customInstall, che
;           gira dentro la sezione di installazione: i file nuovi sono gia' al loro posto e il
;           programma e' gia' stato chiuso da CHECK_APP_RUNNING, che con customCheckAppRunning
;           (qui sopra) lo cerca per nome, anche la versione portable. Tocca SOLO la cartella dei
;           dati dell'app: le foto e i .txt dell'utente stanno nelle sue cartelle, non qui.
; ENGLISH: The deletion itself, only when the box was ticked. It sits in customInstall, which
;          runs inside the install section: the new files are already in place and the app has
;          already been closed by CHECK_APP_RUNNING, which with customCheckAppRunning (above)
;          looks for it by name, the portable version included. It touches ONLY the app's own
;          data folder; the user's photos and .txt files live in their own folders, not here.
;
; ITALIANO: Poi il collegamento sul desktop, se c'era gia' all'avvio (customInit, qui sotto): si
;           ricrea verso la cartella NUOVA. Serve quando un aggiornamento sceglie un'altra cartella: il
;           programma viene tolto dalla vecchia e il collegamento rimasto punterebbe a un programma che
;           non c'e' piu'. Lo toglie il disinstallatore installato, se ha il segno RemovesOnlyOwnFiles;
;           fino alla 2.0.5 lo toglie replaceOldUninstaller (qui sopra) e quel disinstallatore di norma
;           non parte.
;           Vale anche togliendo la spunta "Crea un collegamento sul desktop" nella pagina finale
;           e con /S: un collegamento che c'era resta, verso il programma nuovo. La spunta crea il
;           collegamento quando non c'era (e lo riscrive uguale quando c'era).
; ENGLISH: Then the desktop shortcut, if it was already there at startup (customInit, below): it is
;          created again towards the NEW folder. It matters when an update picks another folder: the
;          program is removed from the old one and the shortcut left behind would point at a program
;          that is no longer there. The installed uninstaller removes it, if it has the
;          RemovesOnlyOwnFiles mark; up to 2.0.5 replaceOldUninstaller (above) removes it and that
;          uninstaller normally does not start.
;          It also holds when the "Create a desktop shortcut" box on the finish page is cleared and
;          with /S: a shortcut that was there stays, towards the new program. The box creates the
;          shortcut when it was not there (and writes it again, identical, when it was).
;
; ITALIANO: Infine il segno RemovesOnlyOwnFiles: dice al prossimo installer che il disinstallatore appena
;           installato toglie solo i file del programma (vedi replaceOldUninstaller, qui sopra).
; ENGLISH: Last, the RemovesOnlyOwnFiles mark: it tells the next installer that the uninstaller just
;          installed removes only the program's files (see replaceOldUninstaller, above).
!macro customInstall
  !ifdef APP_PACKAGE_NAME
    ${If} $CleanInstall == ${BST_CHECKED}
      RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
    ${EndIf}
  !endif
  ${If} $DesktopShortcutWasThere == "1"
    Call CreateDesktopShortcutNow
  ${EndIf}
  WriteRegStr SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" RemovesOnlyOwnFiles "true"
!macroend

; ITALIANO: Si guarda SOLO qui, in .onInit, prima di qualunque pagina e prima che giri il
;           disinstallatore vecchio. electron-builder la inserisce solo nell'installer (installer.nsi,
;           dentro !ifndef BUILD_UNINSTALLER), dopo initMultiUser: $DESKTOP e' gia' quello
;           dell'utente.
; ENGLISH: Checked ONLY here, in .onInit, before any page and before the old uninstaller runs.
;          electron-builder inserts it only in the installer (installer.nsi, inside !ifndef
;          BUILD_UNINSTALLER), after initMultiUser: $DESKTOP is already the user's one.
!macro customInit
  ${If} ${FileExists} "$DESKTOP\Images Tag Manager for LORAs.lnk"
    StrCpy $DesktopShortcutWasThere "1"
  ${EndIf}
!macroend

; ITALIANO: Lingua PREDEFINITA del wizard = INGLESE, qualunque sia la lingua di
;           Windows. Senza questo, NSIS preseleziona la lingua di sistema (su un
;           Windows italiano si apriva in italiano).
;           $LANGUAGE va impostato PRIMA che compaia il selettore: electron-builder
;           inserisce preInit dentro .onInit alla riga 55-56, mentre il selettore
;           (MUI_LANGDLL_DISPLAY) arriva alla riga 60 - quindi qui siamo in tempo.
;           Il selettore non salva la scelta nel registro (MUI_LANGDLL_REGISTRY non
;           e' definito), percio' e' $LANGUAGE a decidere la voce preselezionata.
;           L'utente resta liberissimo di scegliere un'altra lingua dall'elenco.
; ENGLISH: DEFAULT wizard language = ENGLISH, whatever the Windows language is.
;          Without this NSIS preselects the system language (on an Italian Windows it
;          opened in Italian). $LANGUAGE must be set BEFORE the selector appears:
;          electron-builder inserts preInit inside .onInit at lines 55-56, while the
;          selector (MUI_LANGDLL_DISPLAY) comes at line 60 - so this is in time. The
;          selector does not persist the choice (MUI_LANGDLL_REGISTRY is not defined),
;          so $LANGUAGE decides the preselected entry. The user can still pick any
;          other language from the list.
!macro preInit
  StrCpy $LANGUAGE ${LANG_ENGLISH}
!macroend

; ITALIANO: Salta la pagina "Per chi installare?" e installa SEMPRE solo per
;           l'utente corrente (niente richiesta di privilegi amministratore).
;           electron-builder inserisce questa macro dentro la funzione della
;           pagina di scelta modalita' (multiUserUi.nsh:41); mettendo
;           $isForceCurrentInstall a "1" il codice subito dopo
;           (multiUserUi.nsh:59-62) forza la modalita' utente e fa Abort della
;           pagina, che quindi non viene mai mostrata. Vale anche per il
;           disinstallatore, coerente con l'installazione per-utente.
; ENGLISH: Skip the "Who should this be installed for?" page and ALWAYS install
;          for the current user only (no admin elevation). electron-builder
;          inserts this macro inside the install-mode page function
;          (multiUserUi.nsh:41); setting $isForceCurrentInstall to "1" makes the
;          following code (multiUserUi.nsh:59-62) force per-user mode and Abort
;          the page, so it never shows. Also applies to the uninstaller.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; ITALIANO: Alla disinstallazione togliamo anche il collegamento sul desktop
;           (electron-builder non lo fa: createDesktopShortcut e' false).
;           Solo nella disinstallazione VERA: in un aggiornamento l'installer
;           nuovo fa girare questo disinstallatore con --updated (installUtil.nsh,
;           uninstallOldVersion) e il collegamento deve restare al suo posto.
; ENGLISH: On uninstall also remove the desktop shortcut (electron-builder
;          skips it because createDesktopShortcut is false). Only on a REAL
;          uninstall: during an update the new installer runs this uninstaller
;          with --updated (installUtil.nsh, uninstallOldVersion) and the
;          shortcut must stay where it is.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Delete "$DESKTOP\Images Tag Manager for LORAs.lnk"
  ${endIf}
!macroend
