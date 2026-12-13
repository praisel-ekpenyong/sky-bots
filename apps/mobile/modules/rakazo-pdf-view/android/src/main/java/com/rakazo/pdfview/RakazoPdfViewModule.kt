package com.skybots.pdfview

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** A PDF drawn with the system PdfRenderer; Android's WebView cannot show one. */
class SkyBotsPdfViewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SkyBotsPdfView")

    View(SkyBotsPdfView::class) {
      Events("onLoadError")
      Prop("uri") { view: SkyBotsPdfView, uri: String -> view.load(uri) }
      OnViewDestroys { view: SkyBotsPdfView -> view.release() }
    }
  }
}
