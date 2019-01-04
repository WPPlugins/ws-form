<?php

	// Form - Admin Page
?>
<div id="wsf-wrapper" class="<?php WS_Form_Common::wrapper_classes(); ?>">

<!-- Header -->
<div class="wsf-heading">
<h1 class="wp-heading-inline"><?php _e('Forms', 'ws-form'); ?></h1>
<?php

	if(WS_Form_Common::can_user('create_form')) {
?>
<a class="wsf-button wsf-button-small wsf-button-information" href="<?php echo WS_Form_Common::get_admin_url('ws-form-add'); ?>" ><?php WS_Form_Common::render_icon_16_svg('plus'); ?> <?php _e('Add New', 'ws-form'); ?></a>
<?php
	}
?>
</div>
<hr class="wp-header-end">
<!-- /Header -->
<?php

	// Prepare
	$this->ws_form_wp_list_table_form_obj->prepare_items();

	$this->ws_form_wp_list_table_form_obj->views();
?>
<!-- Form Table -->
<form method="get">
<input type="hidden" name="page" value="ws-form">
<?php

	// Display
	$this->ws_form_wp_list_table_form_obj->display();
?>
</form>
<!-- /Form Table -->

<!-- Form Actions -->
<form action="<?php echo WS_Form_Common::get_admin_url(); ?>" id="ws-form-action-do" method="post">
<input type="hidden" name="_wpnonce" value="<?php echo wp_create_nonce('wp_rest'); ?>">
<input type="hidden" name="page" value="ws-form">
<input type="hidden" id="ws-form-action" name="action" value="">
<input type="hidden" id="ws-form-id" name="id" value="">
<input type="hidden" id="ws-form-paged" name="paged" value="<?php echo WS_Form_Common::get_query_var('paged'); ?>">
<input type="hidden" id="ws-form-status" name="ws-form-status" value="<?php echo WS_Form_Common::get_query_var('ws-form-status'); ?>">
</form>
<!-- /Form Actions -->

<script>

	(function($) {

		$('[data-action]').click(function() {

			$('#ws-form-action').val($(this).attr('data-action'));
			$('#ws-form-id').val($(this).attr('data-id'));
			$('#ws-form-action-do').submit();
		});

	})(jQuery);

</script>

</div>
