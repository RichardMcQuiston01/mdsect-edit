; Adds "Open folder in MDSect Editor" to Explorer for the current user.
; Right-click a folder, or the empty space inside one. The uninstaller
; removes both entries.

!macro customInstall
  WriteRegStr HKCU "Software\Classes\Directory\shell\MDSectEditor" "" "Open folder in MDSect Editor"
  WriteRegStr HKCU "Software\Classes\Directory\shell\MDSectEditor" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr HKCU "Software\Classes\Directory\shell\MDSectEditor\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\MDSectEditor" "" "Open folder in MDSect Editor"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\MDSectEditor" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\MDSectEditor\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%V"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\Directory\shell\MDSectEditor"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\MDSectEditor"
!macroend
