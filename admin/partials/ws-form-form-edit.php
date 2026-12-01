<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	// Get ID of form (0 = New)
	$ws_form_form_id = absint(WS_Form_Common::get_query_var('id', 0));
	$ws_form_form_locked = ($ws_form_form_id && WS_Form_Form::db_is_locked_id($ws_form_form_id));

	// Loader icon
	WS_Form_Common::loader();

	if($ws_form_form_locked) {

		ob_start();
?>
<a class="button" href="<?php WS_Form_Common::echo_esc_url(WS_Form_Common::get_preview_url($ws_form_form_id)); ?>" target="wsf-preview-<?php WS_Form_Common::echo_esc_attr($ws_form_form_id); ?>" title="<?php esc_attr_e('Preview', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('visible'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Preview', 'ws-form'); ?></span></a>
<?php
		if(WS_Form_Common::can_user('read_submission')) {
?>
<a class="button" href="<?php WS_Form_Common::echo_esc_url(admin_url('admin.php?page=ws-form-submit&id=' . $ws_form_form_id)); ?>" title="<?php esc_attr_e('Submissions', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('table'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Submissions', 'ws-form'); ?></span></a>
<?php
		}

		WS_Form_Common::admin_header(__('Edit Form', 'ws-form'), ob_get_clean());
		WS_Form_Common::review();

		$ws_form_lock_icon = str_replace(

			'<svg height="16" width="16"',
			'<svg class="wsf-submissions-empty-icon-doc" height="64" width="64"',
			WS_Form_Config::get_icon_16_svg('lock')
		);
?>
<div id="wsf-form-locked" class="wsf-submissions-empty">
	<div class="wsf-submissions-empty-inner">
		<div class="wsf-submissions-empty-icon" aria-hidden="true"><?php

			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- SVG from the icon config
			echo $ws_form_lock_icon;

		?></div>
		<h2 class="wsf-submissions-empty-title"><?php esc_html_e('This Form is Locked', 'ws-form'); ?></h2>
		<p class="wsf-submissions-empty-copy"><?php

			if(WS_Form_Common::can_user('unlock_form')) {

				esc_html_e('Unlock it to make changes.', 'ws-form');

			} else {

				esc_html_e('You do not have permission to unlock this form.', 'ws-form');
			}

		?> <a href="<?php WS_Form_Common::echo_esc_url(WS_Form_Common::get_plugin_website_url('/knowledgebase/form-locking/')); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e('Learn more', 'ws-form'); ?></a></p>
<?php
		if(WS_Form_Common::can_user('unlock_form')) {
?>
		<form id="wsf-form-unlock" method="post" action="<?php WS_Form_Common::echo_esc_url(WS_Form_Common::get_admin_url('ws-form-edit', $ws_form_form_id)); ?>">
<?php
			wp_nonce_field(WS_FORM_POST_NONCE_ACTION_NAME, WS_FORM_POST_NONCE_FIELD_NAME);
?>
			<input type="hidden" name="page" value="ws-form-edit" />
			<input type="hidden" name="id" value="<?php WS_Form_Common::echo_esc_attr($ws_form_form_id); ?>" />
			<input type="hidden" name="action" value="wsf-form-unlock" />
			<button type="submit" class="button button-primary wsf-submissions-empty-action"><?php esc_html_e('Unlock', 'ws-form'); ?></button>
		</form>
<script>
(function($) {

	'use strict';

	$(function() {

		var form = document.getElementById('wsf-form-unlock');
		if(!form) { return; }

		var wsf_obj = new $.WS_Form();

		wsf_obj.get_configuration(function() {

			$(form).on('submit', function(e) {

				e.preventDefault();

				wsf_obj.confirm_modal(

					wsf_obj.language('form_unlock_confirm', false, false),
					function() { form.submit(); },
					{
						title: wsf_obj.language('form_unlock'),
						confirm_label: wsf_obj.language('form_unlock')
					}
				);
			});

		}, false, true);
	});

})(jQuery);
</script>
<?php
		}
?>
	</div>
</div>
<?php
		return;
	}
?>
<!-- Layout Editor -->
<div id="wsf-layout-editor">

<!-- Header -->
<div class="wsf-loading-hidden">
<?php

	ob_start();

	// Preview
?>
<a data-action="wsf-preview" class="button" href="<?php WS_Form_Common::echo_esc_url(WS_Form_Common::get_preview_url($ws_form_form_id)); ?>" target="wsf-preview-<?php WS_Form_Common::echo_esc_attr($ws_form_form_id); ?>" title="<?php esc_attr_e('Preview', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('visible'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Preview', 'ws-form'); ?></span></a>
<?php

	// Style
	if(WS_Form_Common::styler_visible_admin()) {
?>
<a data-action="wsf-style" class="button" href="#" title="<?php esc_attr_e('Style', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('style'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Style', 'ws-form'); ?></span></a>
<?php
	}

	// Submissions
	if(WS_Form_Common::can_user('read_submission')) {
?>
<a data-action="wsf-submission" class="button" href="<?php WS_Form_Common::echo_esc_url(admin_url('admin.php?page=ws-form-submit&id=' . $ws_form_form_id)); ?>" title="<?php esc_attr_e('Submissions', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('table'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Submissions', 'ws-form'); ?></span></a>
<?php
	}

	// Diagnostics
	if(WS_Form_Common::diagnostics_enabled() && WS_Form_Common::can_user('read_form')) {
?>
<a data-action="wsf-diagnostics" class="button" href="#" role="button" aria-haspopup="dialog" aria-controls="wsf-diagnostics-modal" title="<?php esc_attr_e('Diagnostics', 'ws-form'); ?>"><span aria-hidden="true"><?php WS_Form_Common::render_icon_16_svg('clipboard'); ?></span> <span class="wsf-admin-header-action-label"><?php esc_html_e('Diagnostics', 'ws-form'); ?></span></a>
<?php
	}

	// Hook for additional buttons
	// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
	do_action('wsf_form_edit_nav_left', $ws_form_form_id);
?>
<ul class="wsf-settings wsf-settings-form">
<?php
	// DOM order matches the screen: undo, redo, import, export
	// Tooltips open left so they stay in the header and are not covered by the sidebar
?>
<li><button type="button" class="wsf-undo-inactive" data-action="wsf-undo" aria-disabled="true" aria-label="<?php esc_attr_e('Undo', 'ws-form'); ?>"<?php WS_Form_Common::echo_esc_attr_tooltip(__('Undo', 'ws-form'), 'left'); ?>><?php WS_Form_Common::render_icon_16_svg('undo'); ?></button></li>
<li><button type="button" class="wsf-redo-inactive" data-action="wsf-redo" aria-disabled="true" aria-label="<?php esc_attr_e('Redo', 'ws-form'); ?>"<?php WS_Form_Common::echo_esc_attr_tooltip(__('Redo', 'ws-form'), 'left'); ?>><?php WS_Form_Common::render_icon_16_svg('redo'); ?></button></li>
<?php

	// Import
	if(WS_Form_Common::can_user('import_form')) {
?>
<li><button type="button" data-action="wsf-form-upload" aria-label="<?php esc_attr_e('Import Form', 'ws-form'); ?>"<?php WS_Form_Common::echo_esc_attr_tooltip(__('Import Form', 'ws-form'), 'left'); ?>><?php WS_Form_Common::render_icon_16_svg('upload'); ?></button></li>
<?php
	}

	// Export
	if(WS_Form_Common::can_user('export_form')) {
?>
<li><button type="button" data-action="wsf-form-download" aria-label="<?php esc_attr_e('Export Form', 'ws-form'); ?>"<?php WS_Form_Common::echo_esc_attr_tooltip(__('Export Form', 'ws-form'), 'left'); ?>><?php WS_Form_Common::render_icon_16_svg('download'); ?></button></li>
<?php
	}
?>
</ul>
<?php

	// Build / sidebar open (mobile only — styled like other header action buttons)
?>
<button type="button" data-action-sidebar="toolbox" class="button wsf-admin-header-sidebar-open" title="<?php esc_attr_e('Build', 'ws-form'); ?>"><?php WS_Form_Common::render_icon_16_svg('tools'); ?> <span class="wsf-admin-header-action-label"><?php esc_html_e('Build', 'ws-form'); ?></span></button>
<?php

	// Publish (rightmost)
	if(WS_Form_Common::can_user('publish_form')) {
?>
<button type="button" data-action="wsf-publish" class="button button-primary" disabled><?php esc_html_e('Publish', 'ws-form'); ?></button>
<?php
	}

	WS_Form_Common::admin_header(__('Edit Form', 'ws-form'), ob_get_clean());
?>
</div>
<!-- /Header -->
<?php

	// Review nag
	WS_Form_Common::review();

	// Import (form JSON — viewport-fixed drop zone)
	$this->render_object_upload_dropzone('import_form');
?>
<!-- Wrapper -->
<div id="poststuff" class="wsf-loading-hidden">

<!-- Label -->
<div id="titlediv">
<div id="titlewrap">

<label class="screen-reader-text" id="title-prompt-text" for="title"><?php esc_html_e('Form Label', 'ws-form'); ?></label>
<input type="text" id="title" class="wsf-field" placeholder="<?php esc_html_e('Form Label', 'ws-form'); ?>" data-action="wsf-form-label" name="form_label" size="30" value="" spellcheck="true" autocomplete="off" />
<span class="wsf-form-label-id"></span>
<button type="button" data-action="wsf-label-save" class="button button-primary"><?php esc_html_e('Save', 'ws-form'); ?></button>

</div>
</div>
<!-- /Label -->

<!-- Form -->
<div id="wsf-form" class="wsf-form wsf-form-canvas"></div>
<!-- /Form -->

</div>
<!-- /Wrapper -->

<!-- Breakpoints -->
<div id="wsf-breakpoints"></div>
<!-- /Breakpoints -->

</div>
<!-- /Layout Editor -->

<!-- Popover -->
<div id="wsf-popover" class="wsf-ui-cancel"></div>
<!-- /Popover -->

<!-- Field Draggable Container (Fixes Chrome bug) -->
<div class="wsf-field-selector"><div id="wsf-field-draggable"><ul></ul></div></div>
<!-- /Field Draggable Container (Fixes Chrome bug) -->

<!-- Section Draggable Container (Fixes Chrome bug) -->
<div class="wsf-section-selector"><div id="wsf-section-draggable"><ul></ul></div></div>
<!-- /Section Draggable Container (Fixes Chrome bug) -->

<!-- Sidebars -->
<div id="wsf-sidebars"></div>
<!-- /Sidebars -->

<!-- Variable Helper -->
<?php

	WS_Form_Modal::render(array(

		'id'		=> 'wsf-variable-helper-modal',
		'title'		=> __('Variables', 'ws-form'),
		'backdrop'	=> false,
		'dialog'	=> false,
		'draggable'	=> true,
		'content'	=> function() {
?>
<!-- Variable Helper - Search -->
<div id="wsf-variable-helper-search">

<input id="wsf-variable-helper-search-input" class="wsf-field" type="search" placeholder="<?php esc_attr_e('Variable search...', 'ws-form'); ?>" />

</div>
<!-- Variable Helper - /Search -->

<!-- Variable Helper - Search - No Results -->
<div id="wsf-variable-helper-search-no-results">

<p><?php esc_html_e('No results', 'ws-form'); ?></p>

</div>
<!-- /Variable Helper - /Search - No Results -->

<!-- Variable Helper - Tabs -->
<div id="wsf-variable-helper-variables"></div>
<!-- /Variable Helper - /Tabs -->
<?php
		}
	));

	if(WS_Form_Common::diagnostics_enabled()) {

	WS_Form_Modal::render(array(

		'id'			=> 'wsf-diagnostics-modal',
		'title'			=> __('Diagnostics', 'ws-form'),
		'attributes'	=> array(

			'data-can-edit'	=> WS_Form_Common::can_user('edit_form') ? '1' : '0'
		),
		'content'		=> function() use ($ws_form_form_id) {
?>
<div id="wsf-diagnostics-progress" class="wsf-diagnostics-track" role="progressbar" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0" aria-labelledby="wsf-diagnostics-status"><div id="wsf-diagnostics-progress-bar"></div></div>
<div class="wsf-diagnostics-meta"><span id="wsf-diagnostics-status"></span><span id="wsf-diagnostics-count" aria-hidden="true"></span></div>
<div id="wsf-diagnostics-live" class="screen-reader-text" role="status" aria-live="polite" aria-atomic="true"></div>
<div id="wsf-diagnostics-results"><?php WS_Form_Diagnostic::echo_framework($ws_form_form_id); ?></div>
<?php
		},
		'buttons'		=> array(

			'cancel'	=> array(

				array(

					'label'	=> __('Close', 'ws-form')
				),
				array(

					'label'			=> __('Copy Report', 'ws-form'),
					'action'		=> 'wsf-diagnostics-copy',
					'disabled'		=> true,
					'attributes'	=> array(

						'data-label-copy'	=> __('Copy Report', 'ws-form'),
						'data-label-copied'	=> __('Copied!', 'ws-form')
					)
				),
				array(

					'label'		=> __('Download Report', 'ws-form'),
					'action'	=> 'wsf-diagnostics-download',
					'disabled'	=> true
				)
			),
			'primary'	=> array(

				'label'		=> __('Test Again', 'ws-form'),
				'action'	=> 'wsf-diagnostics-again',
				'disabled'	=> true
			)
		)
	));

	}
?>
<!-- /Variable Helper -->

<script>

<?php

	// Get form data
	try {

		$ws_form_form = new WS_Form_Form();
		$ws_form_form->id = $ws_form_form_id;
		$ws_form_form_object = $ws_form_form->db_read(true, true);
		$ws_form_json_form = wp_json_encode($ws_form_form_object);

	} catch(Exception $e) {

		$ws_form_json_form = false;
	}
?>

	// Embed form data
	var wsf_form_json = { <?php

	WS_Form_Common::echo_esc_html(absint($ws_form_form_id));

?>: <?php

	WS_Form_Common::echo_json($ws_form_json_form);
?> };

	var wsf_obj = null;

	(function($) {

		'use strict';

		// On load
		$(function() {

			// Initialize WS Form
			var wsf_obj = new $.WS_Form();

			// Render form
			wsf_obj.render({

				'obj': '#wsf-form',
				'form_id': <?php WS_Form_Common::echo_esc_attr($ws_form_form_id); ?>
			});
		});

	})(jQuery);

</script>
