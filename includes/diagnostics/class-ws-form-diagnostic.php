<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic {

		public static function load() {

			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-honeypot.php';
			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-random-text.php';
			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-captcha.php';
			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-email.php';
			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-submit.php';
			require_once WS_FORM_PLUGIN_DIR_PATH . 'includes/diagnostics/class-ws-form-diagnostic-submit-action.php';
		}

		public static function context() {

			$context = array(

				'version'				=> WS_FORM_VERSION,
				'edition'				=> WS_FORM_EDITION,
				'name'					=> WS_FORM_NAME_PRESENTABLE,
				'item_id'				=> defined('WS_FORM_LICENSE_ITEM_ID') ? WS_FORM_LICENSE_ITEM_ID : 0,
				'license_key'			=> '',
				'license_activated'		=> false,
				'license_expires'		=> '',
				'license_status'		=> __('Unlicensed', 'ws-form'),
			);


			return $context;
		}

		public static function form($form_id) {

			$form_id = absint($form_id);

			if($form_id === 0) {

				throw new Exception(esc_html__('Invalid form ID.', 'ws-form'));
			}

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = $form_id;

			return $ws_form_form->db_read(true, true);
		}

		public static function checks($form, $check_id, $refresh, $context) {

			// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- All hooks prefixed with wsf_
			$checks = apply_filters('wsf_form_diagnostics', array(), $form, $check_id, $refresh, $context);

			return is_array($checks) ? $checks : array();
		}

		public static function run($form_id, $check_id = '', $refresh = false) {

			if(!WS_Form_Common::can_user('read_form') && !WS_Form_Common::can_user('edit_form')) {

				WS_Form_Common::user_must('read_form');
			}

			$form = self::form($form_id);
			$context = self::context();
			$checks = self::checks($form, $check_id, $refresh, $context);
			$check_id = is_string($check_id) ? $check_id : '';

			if($check_id === '') {

				return array(

					'form_id' => absint($form_id),
					'checks' => self::list_checks($checks),
				);
			}

			if($check_id === 'addons') {

				return array(

					'form_id' => absint($form_id),
					'checks' => self::finished_results($checks, 'addons'),
				);
			}

			if($check_id === 'all') {

				return array(

					'form_id' => absint($form_id),
					'checks' => self::run_checks($form, $checks, $refresh, $context, 'all'),
				);
			}

			return array(

				'form_id' => absint($form_id),
				'checks' => self::run_checks($form, $checks, $refresh, $context, $check_id),
			);
		}

		public static function fix($form_id, $check_id, $fix) {

			WS_Form_Common::user_must('edit_form');

			if(!is_array($fix) || empty($fix['type']) || !is_string($fix['type'])) {

				throw new Exception(esc_html__('Invalid diagnostic fix.', 'ws-form'));
			}

			$form_id = absint($form_id);
			$form = self::form($form_id);
			WS_Form_Form::db_throw_if_locked($form_id);

			switch($fix['type']) {

				case 'enable_meta' :

					self::fix_enable_meta($form_id, $fix);
					break;

				case 'add_field' :

					self::fix_add_field($form, $form_id, $fix);
					break;

				case 'add_action' :

					self::fix_add_action($form, $form_id, $fix);
					break;

				default :

					throw new Exception(esc_html__('Invalid diagnostic fix.', 'ws-form'));
			}

			$ws_form_form = new WS_Form_Form();
			$ws_form_form->id = $form_id;
			$ws_form_form->db_checksum();

			$result = self::run($form_id, $check_id, true);
			$result['reload'] = true;

			return $result;
		}

		private static function list_checks($checks) {

			$list = array();

			foreach($checks as $check) {

				if(!is_array($check) || empty($check['id']) || !is_scalar($check['id'])) { continue; }

				if(isset($check['status']) && empty($check['callback'])) { continue; }

				$list[] = array(

					'id' => (string) $check['id'],
					'group' => (isset($check['group']) && is_scalar($check['group'])) ? (string) $check['group'] : '',
					'group_label' => (isset($check['group_label']) && is_scalar($check['group_label'])) ? (string) $check['group_label'] : '',
					'label' => (isset($check['label']) && is_scalar($check['label'])) ? (string) $check['label'] : '',
				);
			}

			return $list;
		}

		private static function run_checks($form, $checks, $refresh, $context, $check_id) {

			$results = array();

			foreach($checks as $check) {

				if(!is_array($check) || empty($check['id'])) { continue; }

				$is_finished = isset($check['status']) && empty($check['callback']);

				if($is_finished) {

					if(($check_id === 'all') || ($check_id === $check['id'])) {

						$results[] = self::public_result($check);
					}

					continue;
				}

				if(($check_id !== 'all') && ($check_id !== $check['id'])) { continue; }

				if(empty($check['callback']) || !is_callable($check['callback'])) { continue; }

				$result = call_user_func($check['callback'], $form, $check, $refresh, $context);

				if(is_array($result)) {

					$results[] = self::public_result(array_merge($check, $result));
				}
			}

			return $results;
		}

		private static function finished_results($checks, $check_id) {

			$results = array();

			foreach($checks as $check) {

				if(!is_array($check) || empty($check['status']) || !empty($check['callback'])) { continue; }

				if(($check_id !== 'addons') && ($check_id !== 'all') && ($check_id !== $check['id'])) { continue; }

				$results[] = self::public_result($check);
			}

			return $results;
		}

		private static function normalize_status($status) {

			$status = is_string($status) ? strtolower(trim($status)) : '';

			if($status === 'fail') { return 'error'; }
			if($status === 'warning') { return 'warn'; }

			if(in_array($status, array('pass', 'recommended', 'warn', 'error', 'unavailable', 'upgrade'), true)) {

				return $status;
			}

			return 'unavailable';
		}

		public static function public_result($check) {

			$result = array(

				'id' => (isset($check['id']) && is_scalar($check['id'])) ? (string) $check['id'] : '',
				'group' => (isset($check['group']) && is_scalar($check['group'])) ? (string) $check['group'] : '',
				'group_label' => (isset($check['group_label']) && is_scalar($check['group_label'])) ? (string) $check['group_label'] : '',
				'label' => (isset($check['label']) && is_scalar($check['label'])) ? (string) $check['label'] : '',
				'status' => self::normalize_status(isset($check['status']) ? $check['status'] : ''),
				'message' => (isset($check['message']) && is_scalar($check['message'])) ? (string) $check['message'] : '',
			);

			if(!empty($check['details']) && is_array($check['details'])) {

				$details = array();

				foreach($check['details'] as $detail) {

					if(!is_array($detail)) { continue; }

					$detail_label = (isset($detail['label']) && is_scalar($detail['label'])) ? trim((string) $detail['label']) : '';
					$detail_value = (isset($detail['value']) && is_scalar($detail['value'])) ? trim((string) $detail['value']) : '';

					if(($detail_label === '') || ($detail_value === '')) { continue; }

					$details[] = array(

						'label' => $detail_label,
						'value' => $detail_value,
					);
				}

				if(count($details) > 0) { $result['details'] = $details; }
			}

			if(!empty($check['fix']) && is_array($check['fix'])) {

				$fix = self::public_fix($check['fix']);

				if($fix !== false) { $result['fix'] = $fix; }
			}

			if(!empty($check['fixes']) && is_array($check['fixes'])) {

				$fixes = array();

				foreach($check['fixes'] as $fix) {

					$fix = self::public_fix($fix);

					if($fix !== false) { $fixes[] = $fix; }
				}

				if(count($fixes) > 0) { $result['fixes'] = $fixes; }
			}

			if(!empty($check['retest'])) { $result['retest'] = true; }

			return $result;
		}

		private static function public_fix($fix) {

			if(!is_array($fix) || empty($fix['type']) || !is_string($fix['type'])) { return false; }

			switch($fix['type']) {

				case 'enable_meta' :

					$meta_key = (isset($fix['meta_key']) && is_string($fix['meta_key'])) ? $fix['meta_key'] : '';

					if(!in_array($meta_key, array('honeypot', 'random_text'), true)) { return false; }

					return array(

						'type' => 'enable_meta',
						// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
						'meta_key' => $meta_key,
						'label' => (isset($fix['label']) && is_scalar($fix['label'])) ? (string) $fix['label'] : __('Enable', 'ws-form'),
					);

				case 'add_field' :

					$type = (isset($fix['field_type']) && is_string($fix['field_type'])) ? $fix['field_type'] : '';

					if(!self::field_type_allowed($type)) { return false; }

					return array(

						'type' => 'add_field',
						'field_type' => $type,
						'label' => (isset($fix['label']) && is_scalar($fix['label'])) ? (string) $fix['label'] : __('Add', 'ws-form'),
					);

				case 'add_action' :

					if(((isset($fix['action_id']) && is_string($fix['action_id'])) ? $fix['action_id'] : '') !== 'message') { return false; }

					return array(

						'type' => 'add_action',
						'action_id' => 'message',
						'label' => (isset($fix['label']) && is_scalar($fix['label'])) ? (string) $fix['label'] : __('Add Show Message', 'ws-form'),
					);

				case 'open_action' :

					return array(

						'type' => 'open_action',
						'row_id' => absint(isset($fix['row_id']) ? $fix['row_id'] : 0),
						'label' => (isset($fix['label']) && is_scalar($fix['label'])) ? (string) $fix['label'] : __('Actions', 'ws-form'),
					);

				case 'url' :

					if(empty($fix['url']) || !is_string($fix['url'])) { return false; }

					$url = esc_url_raw($fix['url'], array('http', 'https'));

					if($url === '') { return false; }

					return array(

						'type' => 'url',
						'url' => $url,
						'label' => (isset($fix['label']) && is_scalar($fix['label'])) ? (string) $fix['label'] : __('Settings', 'ws-form'),
					);
			}

			return false;
		}

		private static function field_type_allowed($type) {

			if($type === 'submit') { return true; }

			$captcha_types = array('recaptcha', 'hcaptcha', 'turnstile', 'captchafox');

			if(!in_array($type, $captcha_types, true)) { return false; }

			$site_key = WS_Form_Common::option_get($type . '_site_key', '');

			return ($site_key !== '') && ($site_key !== false);
		}

		private static function fix_enable_meta($form_id, $fix) {

			$meta_key = isset($fix['meta_key']) ? $fix['meta_key'] : '';

			if(!in_array($meta_key, array('honeypot', 'random_text'), true)) {

				throw new Exception(esc_html__('Invalid diagnostic fix.', 'ws-form'));
			}

			$ws_form_meta = new WS_Form_Meta();
			$ws_form_meta->object = 'form';
			$ws_form_meta->parent_id = $form_id;
			$ws_form_meta->db_update_from_array(array($meta_key => 'on'));
		}

		public static function has_content($value) {

			if(!is_scalar($value)) { return false; }

			$raw = trim((string) $value);

			if($raw === '') { return false; }

			if(preg_match('/<(img|svg|iframe|video|audio|canvas|object|embed|table|hr)\b/i', $raw)) { return true; }

			$text = html_entity_decode(wp_strip_all_tags($raw), ENT_QUOTES, 'UTF-8');
			$text = str_replace("\xc2\xa0", ' ', $text);

			return (trim($text) !== '');
		}

		public static function is_checkout_button_type($field_type, $field_types = null) {

			if(!is_string($field_type) || ($field_type === '') || ($field_type === 'submit')) { return false; }

			if($field_type === 'wc_add_to_cart') { return true; }

			if((strlen($field_type) > 9) && (substr($field_type, -9) === '_checkout')) { return true; }

			if($field_types === null) {

				$field_types = WS_Form_Config::get_field_types_flat();
			}

			if(
				is_array($field_types) &&
				isset($field_types[$field_type]['mask_field']) &&
				is_string($field_types[$field_type]['mask_field']) &&
				(
					(strpos($field_types[$field_type]['mask_field'], 'data-ecommerce-payment') !== false) ||
					(strpos($field_types[$field_type]['mask_field'], 'type="submit"') !== false)
				)
			) {
				return true;
			}

			return false;
		}

		public static function is_submit_button_type($field_type, $field_types = null) {

			if($field_type === 'submit') { return true; }

			return self::is_checkout_button_type($field_type, $field_types);
		}

		private static function fix_add_field($form, $form_id, $fix) {

			$type = isset($fix['field_type']) ? $fix['field_type'] : '';

			if(!self::field_type_allowed($type)) {

				throw new Exception(esc_html__('Invalid diagnostic fix.', 'ws-form'));
			}

			$sections = WS_Form_Common::get_sections_from_form($form, true);

			if(!is_array($sections) || (count($sections) === 0)) {

				throw new Exception(esc_html__('This form has no section to add the field to.', 'ws-form'));
			}

			$section_id = 0;
			$section_id_non_repeatable = 0;
			$next_sibling_id = 0;

			foreach($sections as $id => $section) {

				$id = absint($id);
				$section_id = $id;

				if(is_object($section) && empty($section->repeatable)) {

					$section_id_non_repeatable = $id;
				}
			}

			if($section_id_non_repeatable > 0) {

				$section_id = $section_id_non_repeatable;
			}

			if($type !== 'submit') {

				$fields = WS_Form_Common::get_fields_from_form($form, true);
				$field_types = WS_Form_Config::get_field_types_flat();
				$last_submit = null;
				$last_checkout = null;

				if(is_array($fields)) {

					foreach($fields as $field) {

						if(!is_object($field) || empty($field->type) || empty($field->id) || empty($field->section_id)) { continue; }

						$field_type = (string) $field->type;

						if($field_type === 'submit') {

							$last_submit = $field;

						} elseif(self::is_checkout_button_type($field_type, $field_types)) {

							$last_checkout = $field;
						}
					}
				}

				$target_button = ($last_submit !== null) ? $last_submit : $last_checkout;

				if(($target_button !== null) && isset($sections[absint($target_button->section_id)])) {

					$section_id = absint($target_button->section_id);
					$next_sibling_id = absint($target_button->id);
				}
			}

			if($section_id === 0) {

				throw new Exception(esc_html__('This form has no section to add the field to.', 'ws-form'));
			}

			$ws_form_field = new WS_Form_Field();
			$ws_form_field->section_id = $section_id;
			$ws_form_field->type = $type;
			$ws_form_field->form_id = $form_id;

			if($ws_form_field->db_create($next_sibling_id) === false) {

				throw new Exception(esc_html__('The field could not be added.', 'ws-form'));
			}
		}

		private static function fix_add_action($form, $form_id, $fix) {

			if((isset($fix['action_id']) ? $fix['action_id'] : '') !== 'message') {

				throw new Exception(esc_html__('Invalid diagnostic fix.', 'ws-form'));
			}

			$action = WS_Form_Common::get_object_meta_value($form, 'action', false);

			if(is_string($action)) { $action = json_decode($action); }

			if(
				!is_object($action) ||
				!isset($action->groups[0]) ||
				!isset($action->groups[0]->rows) ||
				!is_array($action->groups[0]->rows)
			) {

				throw new Exception(esc_html__('This form has no actions to update.', 'ws-form'));
			}

			$data_grid = new WS_Form_Data_Grid();
			$row_id = $data_grid->get_group_row_id_next($action->groups[0]);

			$row = WS_Form_Action::update_form_action($row_id, 'message', array(

				'action_message_message' => __('Thank you for your submission.', 'ws-form'),
			));

			if(!is_array($row)) {

				throw new Exception(esc_html__('The Show Message action could not be added.', 'ws-form'));
			}

			$action->groups[0]->rows[] = json_decode(wp_json_encode($row));

			$ws_form_meta = new WS_Form_Meta();
			$ws_form_meta->object = 'form';
			$ws_form_meta->parent_id = $form_id;
			$ws_form_meta->db_update_from_array(array('action' => $action));
		}

		public static function echo_framework($form_id) {

			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped in framework_html
			echo self::framework_html($form_id);
		}

		public static function framework_html($form_id) {

			if(!WS_Form_Common::can_user('read_form')) { return ''; }

			try {

				$form = self::form($form_id);

			} catch(Exception $e) {

				return '';
			}

			$context = self::context();
			$checks = self::checks($form, '', false, $context);
			$addons = self::finished_results(self::checks($form, 'addons', false, $context), 'addons');
			$html = '';
			$open_group = '';

			foreach($checks as $check) {

				if(!is_array($check) || empty($check['id']) || !is_scalar($check['id'])) { continue; }

				if(isset($check['status']) && empty($check['callback'])) { continue; }

				$html .= self::framework_open_group($check, $open_group);
				$html .= self::framework_row($check, 'pending', true);
			}

			foreach($addons as $check) {

				if(empty($check['id'])) { continue; }

				$html .= self::framework_open_group($check, $open_group);
				$html .= self::framework_row($check, self::normalize_status(isset($check['status']) ? $check['status'] : 'pass'), false);
			}

			if($open_group !== '') { $html .= '</div>'; }

			return $html;
		}

		private static function framework_open_group($check, &$open_group) {

			$group = self::framework_group_id($check);

			if($group === $open_group) { return ''; }

			$html = ($open_group !== '') ? '</div>' : '';
			$open_group = $group;
			$label = (isset($check['group_label']) && is_scalar($check['group_label']) && ((string) $check['group_label'] !== '')) ? (string) $check['group_label'] : self::framework_group_label($group);

			return $html . '<div class="wsf-diagnostics-group" data-diagnostics-group="' . esc_attr($group) . '"><h3 class="wsf-diagnostics-group-label">' . esc_html($label) . '</h3>';
		}

		private static function framework_group_label($group) {

			switch($group) {

				case 'spam' : return __('Spam Protection', 'ws-form');
				case 'email' :
					/* translators: %s: Action label */
					return sprintf(__('Action: %s', 'ws-form'), __('Send Email', 'ws-form'));
				case 'structure' : return __('Form', 'ws-form');
			}

			return __('Add-ons', 'ws-form');
		}

		private static function framework_group_id($check) {

			return (isset($check['group']) && is_scalar($check['group']) && ((string) $check['group'] !== '')) ? (string) $check['group'] : 'addon';
		}

		private static function framework_row($check, $status, $run) {

			$check_id = (isset($check['id']) && is_scalar($check['id'])) ? (string) $check['id'] : '';
			$detail_id = 'wsf-diagnostics-detail-' . preg_replace('/[^a-zA-Z0-9_-]/', '-', $check_id);
			$check_label = (isset($check['label']) && is_scalar($check['label'])) ? (string) $check['label'] : '';
			$group = self::framework_group_id($check);
			$group_label = (isset($check['group_label']) && is_scalar($check['group_label']) && ((string) $check['group_label'] !== '')) ? (string) $check['group_label'] : self::framework_group_label($group);
			$message = (isset($check['message']) && is_scalar($check['message'])) ? (string) $check['message'] : '';
			$details = ($status === 'pending') ? '' : self::framework_details($check);
			$buttons = ($status === 'pending') ? '' : self::framework_buttons($check);
			$expandable = in_array($status, array('pass', 'recommended', 'warn', 'error', 'unavailable'), true) && (($message !== '') || ($details !== '') || ($buttons !== ''));
			$summary = $expandable ? 'button' : 'div';
			$summary_attr = $expandable ? (' type="button" aria-expanded="false" aria-controls="' . esc_attr($detail_id) . '"') : '';
			$body = (($message !== '') ? '<p class="wsf-diagnostics-message">' . esc_html($message) . '</p>' : '') . $details;
			$actions = ($buttons !== '') ? '<div class="wsf-diagnostics-actions">' . $buttons . '</div>' : '';

			return '<div class="wsf-diagnostics-row"' . ($run ? ' data-diagnostics-run="1"' : '') . ' data-check-id="' . esc_attr($check_id) . '" data-check-label="' . esc_attr($check_label) . '" data-diagnostics-group="' . esc_attr($group) . '" data-group-label="' . esc_attr($group_label) . '" data-status="' . esc_attr($status) . '"><' . $summary . ' class="wsf-diagnostics-summary"' . $summary_attr . '><span class="wsf-diagnostics-mark" aria-hidden="true">' . self::framework_mark($status) . '</span><span class="wsf-diagnostics-name">' . esc_html($check_label) . '</span><span class="wsf-diagnostics-state">' . esc_html(self::framework_state_label($status)) . '</span>' . ($expandable ? self::framework_chevron() : '') . '</' . $summary . '><div id="' . esc_attr($detail_id) . '" class="wsf-diagnostics-detail" hidden><div class="wsf-diagnostics-body">' . $body . '</div>' . $actions . '</div></div>';
		}

		private static function framework_details($check) {

			if(empty($check['details']) || !is_array($check['details'])) { return ''; }

			$items = '';

			foreach($check['details'] as $detail) {

				if(!is_array($detail)) { continue; }

				$label = (isset($detail['label']) && is_scalar($detail['label'])) ? trim((string) $detail['label']) : '';
				$value = (isset($detail['value']) && is_scalar($detail['value'])) ? trim((string) $detail['value']) : '';

				if(($label === '') || ($value === '')) { continue; }

				$items .= '<dt>' . esc_html($label) . '</dt><dd>' . esc_html($value) . '</dd>';
			}

			return ($items !== '') ? '<dl class="wsf-diagnostics-details">' . $items . '</dl>' : '';
		}

		private static function framework_state_label($status) {

			switch($status) {

				case 'pass' : return __('Passed', 'ws-form');
				case 'recommended' : return __('Recommended', 'ws-form');
				case 'warn' : return __('Warning', 'ws-form');
				case 'error' :
				case 'fail' : return __('Error', 'ws-form');
				case 'unavailable' : return __('Unavailable', 'ws-form');
				case 'running' : return __('Checking...', 'ws-form');
			}

			return __('Waiting', 'ws-form');
		}

		private static function framework_chevron() {

			return '<svg class="wsf-diagnostics-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>';
		}

		private static function framework_mark($status) {

			$svg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">%s</svg>';

			switch($status) {

				case 'pass' :

					return sprintf($svg, '<path d="M20 6 9 17l-5-5"></path>');

				case 'recommended' :

					return sprintf($svg, '<path d="M12 19v-9"></path><path d="M12 5h.01"></path>');

				case 'error' :
				case 'fail' :

					return sprintf($svg, '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>');

				case 'warn' :
				case 'unavailable' :

					return sprintf($svg, '<path d="M12 5v9"></path><path d="M12 19h.01"></path>');

				case 'running' :

					return '<span class="wsf-diagnostics-spinner"></span>';
			}

			return '';
		}

		private static function framework_buttons($check) {

			$can_edit = WS_Form_Common::can_user('edit_form');
			$check_id = (isset($check['id']) && is_scalar($check['id'])) ? (string) $check['id'] : '';
			$buttons = '';
			$fixes = array();

			if(!empty($check['fix']) && is_array($check['fix'])) { $fixes[] = $check['fix']; }
			if(!empty($check['fixes']) && is_array($check['fixes'])) { $fixes = array_merge($fixes, $check['fixes']); }

			foreach($fixes as $fix) {

				$fix = self::public_fix($fix);

				if($fix === false) { continue; }

				if(($fix['type'] !== 'url') && !$can_edit) { continue; }

				$label = isset($fix['label']) ? (string) $fix['label'] : '';

				if($fix['type'] === 'url') {

					$url = esc_url($fix['url'], array('http', 'https'));

					if($url === '') { continue; }

					$buttons .= '<a class="button" href="' . $url . '">' . esc_html($label) . '</a>';

					continue;
				}

				$buttons .= '<button type="button" class="button" data-diagnostics-fix="1" data-check-id="' . esc_attr($check_id) . '" data-fix="' . esc_attr(wp_json_encode($fix)) . '">' . esc_html($label) . '</button>';
			}

			if(!empty($check['retest'])) {

				$buttons .= '<button type="button" class="button" data-diagnostics-retest="1" data-check-id="' . esc_attr($check_id) . '">' . esc_html__('Test Again', 'ws-form') . '</button>';
			}

			return $buttons;
		}
	}

	WS_Form_Diagnostic::load();
