package dev.siwna.example

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent

object SiwnaAuth {
    fun launch(context: Context, authorizationEndpoint: String, app: String, redirectUri: String, state: String) {
        val uri = Uri.parse(authorizationEndpoint).buildUpon()
            .appendQueryParameter("app", app)
            .appendQueryParameter("redirect_uri", redirectUri)
            .appendQueryParameter("state", state)
            .build()
        CustomTabsIntent.Builder().build().launchUrl(context, uri)
    }

    fun parseCallback(intent: Intent?, expectedState: String): Pair<String?, String?>? {
        val data = intent?.data ?: return null
        if (data.getQueryParameter("state") != expectedState) return null
        return Pair(data.getQueryParameter("code"), data.getQueryParameter("sk"))
    }
}
